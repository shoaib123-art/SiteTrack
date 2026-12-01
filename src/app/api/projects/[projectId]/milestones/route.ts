import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { milestoneSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/milestones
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

    const milestones = await prisma.milestone.findMany({
      where: { projectId },
      include: {
        _count: { select: { photos: true } },
      },
      orderBy: { dueDate: "asc" },
    });

    return NextResponse.json({ data: milestones });
  } catch (error) {
    console.error("Error listing milestones:", error);
    return NextResponse.json({ error: "Failed to list milestones" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/milestones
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
    const parsed = milestoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const dueDate = new Date(parsed.data.dueDate);
    const initialStatus = dueDate < new Date() ? "OVERDUE" : "PENDING";

    const milestone = await prisma.milestone.create({
      data: {
        projectId,
        title: parsed.data.title,
        description: parsed.data.description,
        dueDate,
        weight: parsed.data.weight,
        status: initialStatus,
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CREATE",
      entity: "Milestone",
      entityId: milestone.id,
      after: milestone,
    });

    return NextResponse.json({ data: milestone }, { status: 201 });
  } catch (error) {
    console.error("Error creating milestone:", error);
    return NextResponse.json({ error: "Failed to create milestone" }, { status: 500 });
  }
}
