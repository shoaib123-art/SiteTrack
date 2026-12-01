import { NextRequest, NextResponse } from "next/server";
import { IssueStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

// GET /api/issues
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");

    const issues = await prisma.issue.findMany({
      where: {
        project: { tenantId: user.tenantId },
        ...(projectId ? { projectId } : {}),
        ...(status ? { status: status as IssueStatus } : {}),
      },
      include: {
        project: { select: { id: true, name: true, code: true } },
        site: { select: { id: true, name: true, code: true } },
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: issues });
  } catch (error) {
    console.error("Error listing issues:", error);
    return NextResponse.json({ error: "Failed to list issues" }, { status: 500 });
  }
}

// POST /api/issues
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const { projectId, siteId, title, description, priority, dueDate, assignedTo } = body;

    if (!projectId || !title) {
      return NextResponse.json(
        { error: "projectId and title are required" },
        { status: 400 }
      );
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const issue = await prisma.issue.create({
      data: {
        projectId,
        siteId: siteId || null,
        title,
        description: description || null,
        priority: priority || "MEDIUM",
        status: "OPEN",
        assignedTo: assignedTo || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        createdBy: user.id,
      },
      include: {
        project: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CREATE",
      entity: "Issue",
      entityId: issue.id,
      after: issue,
    });

    return NextResponse.json({ data: issue }, { status: 201 });
  } catch (error) {
    console.error("Error creating issue:", error);
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}

// PATCH /api/issues - Update issue status/details
export async function PATCH(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const { id, status, priority, assignedTo } = body;
    if (!id) {
      return NextResponse.json({ error: "Issue id is required" }, { status: 400 });
    }

    const existing = await prisma.issue.findFirst({
      where: { id, project: { tenantId: user.tenantId } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const updated = await prisma.issue.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(assignedTo !== undefined ? { assignedTo } : {}),
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "UPDATE",
      entity: "Issue",
      entityId: id,
      before: existing,
      after: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error updating issue:", error);
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}
