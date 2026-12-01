import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

type RouteParams = { params: Promise<{ projectId: string }> };

const addMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["PROJECT_MANAGER", "PLANNER", "CONSULTANT", "CONTRACTOR", "VIEWER"]),
});

// GET /api/projects/[projectId]/members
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

    const members = await prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true, avatar: true, status: true },
        },
      },
      orderBy: { assignedAt: "asc" },
    });

    return NextResponse.json({ data: members });
  } catch (error) {
    console.error("Error listing project members:", error);
    return NextResponse.json({ error: "Failed to list members" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/members
export async function POST(req: NextRequest, { params }: RouteParams) {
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
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Ensure target user belongs to the same tenant
    const targetUser = await prisma.user.findFirst({
      where: { id: parsed.data.userId, tenantId: user.tenantId },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found in organisation" }, { status: 404 });
    }

    const member = await prisma.projectMember.upsert({
      where: {
        projectId_userId: {
          projectId,
          userId: parsed.data.userId,
        },
      },
      update: { role: parsed.data.role },
      create: {
        projectId,
        userId: parsed.data.userId,
        role: parsed.data.role,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatar: true },
        },
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "ASSIGN_MEMBER",
      entity: "ProjectMember",
      entityId: member.id,
      after: { projectId, userId: parsed.data.userId, role: parsed.data.role },
    });

    return NextResponse.json({ data: member }, { status: 201 });
  } catch (error) {
    console.error("Error adding member:", error);
    return NextResponse.json({ error: "Failed to add member" }, { status: 500 });
  }
}
