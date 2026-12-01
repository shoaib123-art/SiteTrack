import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ siteId: string; dprId: string }> };

// GET /api/sites/[siteId]/dprs/[dprId]
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { siteId, dprId } = await params;

    const dpr = await prisma.dPR.findFirst({
      where: {
        id: dprId,
        siteId,
        site: { project: { tenantId: user.tenantId } },
      },
      include: {
        site: {
          include: {
            project: { select: { id: true, name: true, code: true } },
          },
        },
        author: { select: { id: true, name: true, email: true } },
        manpower: true,
        equipment: true,
        materials: true,
        photos: true,
        issues: true,
        progressEntries: {
          include: {
            activity: {
              include: { wbsNode: { select: { code: true, name: true } } },
            },
          },
        },
      },
    });

    if (!dpr) {
      return NextResponse.json({ error: "DPR not found" }, { status: 404 });
    }

    return NextResponse.json({ data: dpr });
  } catch (error) {
    console.error("Error fetching DPR:", error);
    return NextResponse.json({ error: "Failed to fetch DPR" }, { status: 500 });
  }
}

// PATCH /api/sites/[siteId]/dprs/[dprId]
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { siteId, dprId } = await params;

    const existing = await prisma.dPR.findFirst({
      where: {
        id: dprId,
        siteId,
        site: { project: { tenantId: user.tenantId } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "DPR not found" }, { status: 404 });
    }

    if (existing.status === "APPROVED") {
      return NextResponse.json(
        { error: "Approved DPR is locked. Reopen with an audit reason first." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const updated = await prisma.dPR.update({
      where: { id: dprId },
      data: {
        ...(body.weather !== undefined ? { weather: body.weather } : {}),
        ...(body.temperature !== undefined
          ? { temperature: body.temperature ? parseFloat(body.temperature) : null }
          : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.planForTomorrow !== undefined
          ? { planForTomorrow: body.planForTomorrow }
          : {}),
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "UPDATE_DPR",
      entity: "DPR",
      entityId: dprId,
      before: existing,
      after: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error updating DPR:", error);
    return NextResponse.json({ error: "Failed to update DPR" }, { status: 500 });
  }
}

// POST /api/sites/[siteId]/dprs/[dprId] - Workflow transitions (submit/verify/approve/return/reopen)
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { siteId, dprId } = await params;

    const existing = await prisma.dPR.findFirst({
      where: {
        id: dprId,
        siteId,
        site: { project: { tenantId: user.tenantId } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "DPR not found" }, { status: 404 });
    }

    const body = await req.json();
    const action = (body.action || "submit").toLowerCase();
    const now = new Date();

    const updateData: Record<string, unknown> = {};
    if (action === "submit") {
      updateData.status = "SUBMITTED";
      updateData.submittedAt = now;
    } else if (action === "verify") {
      updateData.status = "VERIFIED";
      updateData.verifiedAt = now;
    } else if (action === "approve") {
      updateData.status = "APPROVED";
      updateData.approvedAt = now;
    } else if (action === "return") {
      updateData.status = "RETURNED";
    } else if (action === "reopen") {
      if (!body.reason) {
        return NextResponse.json(
          { error: "Reason is required to reopen an approved DPR" },
          { status: 400 }
        );
      }
      updateData.status = "DRAFT";
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.dPR.update({
        where: { id: dprId },
        data: updateData,
      });

      if (action === "approve") {
        await tx.progressEntry.updateMany({
          where: { dprId },
          data: { status: "APPROVED" },
        });
      } else if (action === "verify") {
        await tx.progressEntry.updateMany({
          where: { dprId },
          data: { status: "VERIFIED" },
        });
      } else if (action === "submit") {
        await tx.progressEntry.updateMany({
          where: { dprId },
          data: { status: "SUBMITTED" },
        });
      }

      return res;
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: `DPR_${action.toUpperCase()}`,
      entity: "DPR",
      entityId: dprId,
      before: { status: existing.status },
      after: { status: updated.status, reason: body.reason },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error transitioning DPR:", error);
    return NextResponse.json({ error: "Failed to process DPR action" }, { status: 500 });
  }
}
