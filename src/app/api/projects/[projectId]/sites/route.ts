import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { siteSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/sites - List sites for a project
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

    const sites = await prisma.site.findMany({
      where: { projectId },
      include: {
        _count: {
          select: {
            dprs: true,
            attendances: true,
            issues: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: sites });
  } catch (error) {
    console.error("Error listing sites:", error);
    return NextResponse.json({ error: "Failed to list sites" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/sites - Create a new site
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
    const parsed = siteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const site = await prisma.site.create({
      data: {
        projectId,
        name: data.name,
        code: data.code,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        geofenceRadius: data.geofenceRadius,
        geofencePolygon: body.geofencePolygon ?? undefined,
        accessNotes: data.accessNotes,
        contactPerson: data.contactPerson,
        scopeDescription: data.scopeDescription,
        budget: data.budget,
        status: "ACTIVE",
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CREATE",
      entity: "Site",
      entityId: site.id,
      after: { name: site.name, code: site.code, projectId },
    });

    return NextResponse.json({ data: site }, { status: 201 });
  } catch (error) {
    console.error("Error creating site:", error);
    return NextResponse.json({ error: "Failed to create site" }, { status: 500 });
  }
}
