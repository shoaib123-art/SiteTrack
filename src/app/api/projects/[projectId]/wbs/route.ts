import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string }> };

interface WBSTreeNode {
  id: string;
  projectId: string;
  parentId: string | null;
  code: string;
  name: string;
  type: string;
  weight: number;
  sortOrder: number;
  boqAmount: number;
  activities: unknown[];
  boqItems: unknown[];
  children: WBSTreeNode[];
}

// GET /api/projects/[projectId]/wbs - Recursive WBS tree
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const nodes = await prisma.wBSNode.findMany({
      where: { projectId },
      include: {
        activities: {
          include: {
            progressEntries: {
              select: { id: true, qtyExecuted: true, percent: true, status: true, date: true },
            },
          },
        },
        boqItems: true,
      },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    });

    const map = new Map<string, WBSTreeNode>();
    for (const n of nodes) {
      const directAmount = n.boqItems.reduce((s, item) => s + Number(item.amount), 0);
      map.set(n.id, {
        id: n.id,
        projectId: n.projectId,
        parentId: n.parentId,
        code: n.code,
        name: n.name,
        type: n.type,
        weight: n.weight,
        sortOrder: n.sortOrder,
        boqAmount: directAmount,
        activities: n.activities,
        boqItems: n.boqItems,
        children: [],
      });
    }

    const roots: WBSTreeNode[] = [];
    for (const node of map.values()) {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    // Roll up BOQ amounts to parents
    const rollUp = (node: WBSTreeNode): number => {
      if (node.children.length === 0) return node.boqAmount;
      const childrenSum = node.children.reduce((s, c) => s + rollUp(c), 0);
      node.boqAmount += childrenSum;
      return node.boqAmount;
    };
    roots.forEach(rollUp);

    return NextResponse.json({ data: roots });
  } catch (error) {
    console.error("Error fetching WBS:", error);
    return NextResponse.json({ error: "Failed to fetch WBS tree" }, { status: 500 });
  }
}

// PATCH /api/projects/[projectId]/wbs - Update WBS node (rename, move, reorder) or create node
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = await req.json();
    const { id, name, code, parentId, weight, sortOrder, type } = body;

    if (!id) {
      // Create new WBS node
      if (!name || !code) {
        return NextResponse.json(
          { error: "Name and code are required to create a WBS node" },
          { status: 400 }
        );
      }
      const created = await prisma.wBSNode.create({
        data: {
          projectId,
          parentId: parentId || null,
          code,
          name,
          type: type || "SECTION",
          weight: weight ?? 0,
          sortOrder: sortOrder ?? 0,
        },
      });
      if (created.type === "ACTIVITY") {
        await prisma.activity.create({
          data: { wbsNodeId: created.id, status: "NOT_STARTED" },
        });
      }
      await logAudit({
        tenantId: user.tenantId,
        actorId: user.id,
        action: "CREATE",
        entity: "WBSNode",
        entityId: created.id,
        after: created,
      });
      return NextResponse.json({ data: created }, { status: 201 });
    }

    const existing = await prisma.wBSNode.findFirst({
      where: { id, projectId },
    });
    if (!existing) {
      return NextResponse.json({ error: "WBS node not found" }, { status: 404 });
    }

    const updated = await prisma.wBSNode.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(code !== undefined ? { code } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
        ...(weight !== undefined ? { weight } : {}),
        ...(sortOrder !== undefined ? { sortOrder } : {}),
        ...(type !== undefined ? { type } : {}),
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "UPDATE",
      entity: "WBSNode",
      entityId: id,
      before: existing,
      after: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error updating WBS:", error);
    return NextResponse.json({ error: "Failed to update WBS" }, { status: 500 });
  }
}
