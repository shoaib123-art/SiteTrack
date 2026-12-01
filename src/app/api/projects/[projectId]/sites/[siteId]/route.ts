import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string; siteId: string }> };

// GET /api/projects/[projectId]/sites/[siteId] - Get site details
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId, siteId } = await params;

    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        projectId,
        project: { tenantId: user.tenantId },
      },
      include: {
        project: { select: { id: true, name: true, code: true, currency: true } },
        dprs: {
          orderBy: { date: "desc" },
          take: 10,
          include: {
            author: { select: { id: true, name: true, email: true } },
            _count: { select: { photos: true, manpower: true } },
          },
        },
        attendances: {
          orderBy: { checkIn: "desc" },
          take: 20,
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        _count: {
          select: { dprs: true, attendances: true, issues: true },
        },
      },
    });

    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    return NextResponse.json({ data: site });
  } catch (error) {
    console.error("Error fetching site:", error);
    return NextResponse.json({ error: "Failed to fetch site" }, { status: 500 });
  }
}

// PATCH /api/projects/[projectId]/sites/[siteId] - Update site
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId, siteId } = await params;

    const existing = await prisma.site.findFirst({
      where: {
        id: siteId,
        projectId,
        project: { tenantId: user.tenantId },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const body = await req.json();
    const allowedFields = [
      "name", "code", "address", "latitude", "longitude",
      "geofenceRadius", "geofencePolygon", "sitePhoto", "accessNotes",
      "contactPerson", "scopeDescription", "budget", "status",
    ];

    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    const site = await prisma.site.update({
      where: { id: siteId },
      data: updateData,
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "UPDATE",
      entity: "Site",
      entityId: site.id,
      before: existing,
      after: site,
    });

    return NextResponse.json({ data: site });
  } catch (error) {
    console.error("Error updating site:", error);
    return NextResponse.json({ error: "Failed to update site" }, { status: 500 });
  }
}

// DELETE /api/projects/[projectId]/sites/[siteId] - Remove site
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId, siteId } = await params;

    const existing = await prisma.site.findFirst({
      where: {
        id: siteId,
        projectId,
        project: { tenantId: user.tenantId },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    await prisma.site.delete({ where: { id: siteId } });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "DELETE",
      entity: "Site",
      entityId: siteId,
      before: existing,
    });

    return NextResponse.json({ data: { id: siteId, deleted: true } });
  } catch (error) {
    console.error("Error deleting site:", error);
    return NextResponse.json({ error: "Failed to delete site" }, { status: 500 });
  }
}
