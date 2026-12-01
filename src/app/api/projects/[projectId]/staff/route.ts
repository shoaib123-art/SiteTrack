import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { staffSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/staff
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

    const assignments = await prisma.staffAssignment.findMany({
      where: {
        projectId,
        staff: { tenantId: user.tenantId },
      },
      include: {
        staff: true,
        site: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: assignments });
  } catch (error) {
    console.error("Error listing project staff:", error);
    return NextResponse.json({ error: "Failed to list staff" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/staff - Create staff profile and assignment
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
    const parsed = staffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const staff = await tx.staffProfile.create({
        data: {
          tenantId: user.tenantId,
          name: parsed.data.name,
          designation: parsed.data.designation,
          organisation: parsed.data.organisation,
          organisationType: parsed.data.organisationType,
          phone: parsed.data.phone,
          email: parsed.data.email,
          qualification: parsed.data.qualification,
          status: "ACTIVE",
        },
      });

      const assignment = await tx.staffAssignment.create({
        data: {
          staffId: staff.id,
          projectId,
          siteId: body.siteId || null,
          duties: body.duties || null,
          responsibilityType: body.responsibilityType || "RESPONSIBLE",
          fromDate: body.fromDate ? new Date(body.fromDate) : new Date(),
          toDate: body.toDate ? new Date(body.toDate) : null,
        },
        include: {
          staff: true,
          site: { select: { id: true, name: true, code: true } },
        },
      });

      return assignment;
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CREATE_AND_ASSIGN",
      entity: "StaffProfile",
      entityId: result.staffId,
      after: result,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    console.error("Error creating project staff:", error);
    return NextResponse.json({ error: "Failed to create staff" }, { status: 500 });
  }
}
