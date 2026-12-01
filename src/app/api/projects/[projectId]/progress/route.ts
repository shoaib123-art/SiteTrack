import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { progressEntrySchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/progress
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

    const { searchParams } = new URL(req.url);
    const activityId = searchParams.get("activityId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: Record<string, unknown> = {
      activity: { wbsNode: { projectId } },
    };
    if (activityId) where.activityId = activityId;
    if (from || to) {
      where.date = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    const entries = await prisma.progressEntry.findMany({
      where,
      include: {
        activity: {
          include: {
            wbsNode: { select: { id: true, code: true, name: true } },
          },
        },
        boqItem: { select: { id: true, itemNo: true, description: true, unit: true, quantity: true, rate: true } },
        enterer: { select: { id: true, name: true, email: true } },
      },
      orderBy: { date: "desc" },
      take: 200,
    });

    return NextResponse.json({ data: entries });
  } catch (error) {
    console.error("Error fetching progress entries:", error);
    return NextResponse.json({ error: "Failed to fetch progress entries" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/progress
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
    const parsed = progressEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const activity = await prisma.activity.findFirst({
      where: {
        id: data.activityId,
        wbsNode: { projectId },
      },
      include: {
        wbsNode: { include: { boqItems: true } },
        progressEntries: {
          where: { status: { not: "REJECTED" } },
        },
      },
    });

    if (!activity) {
      return NextResponse.json({ error: "Activity not found in project" }, { status: 404 });
    }

    const boqTotalQty = activity.wbsNode.boqItems.reduce(
      (s, item) => s + Number(item.quantity),
      0
    );
    const prevCumulativeQty = activity.progressEntries.reduce(
      (s, entry) => s + Number(entry.qtyExecuted || 0),
      0
    );

    // Convert between quantity and percentage using BOQ quantity
    let qtyExecuted = data.qtyExecuted ?? 0;
    let percent = data.percent ?? 0;

    if (data.qtyExecuted !== undefined && boqTotalQty > 0) {
      percent = Math.min(100, Math.round(((prevCumulativeQty + qtyExecuted) / boqTotalQty) * 10000) / 100);
    } else if (data.percent !== undefined && boqTotalQty > 0) {
      const targetQty = (data.percent / 100) * boqTotalQty;
      qtyExecuted = Math.max(0, Math.round((targetQty - prevCumulativeQty) * 10000) / 10000);
    }

    // Validate cumulative quantity does not exceed BOQ quantity + approved variations unless overrideReason provided
    const approvedVariations = await prisma.variation.findMany({
      where: { projectId, status: "APPROVED" },
    });
    const hasOverride = Boolean(body.overrideReason);
    if (
      boqTotalQty > 0 &&
      prevCumulativeQty + qtyExecuted > boqTotalQty * 1.0001 &&
      approvedVariations.length === 0 &&
      !hasOverride
    ) {
      return NextResponse.json(
        {
          error: `Cumulative quantity (${prevCumulativeQty + qtyExecuted}) exceeds BOQ quantity (${boqTotalQty}). Provide an overrideReason to record an overrun.`,
        },
        { status: 400 }
      );
    }

    const entry = await prisma.$transaction(async (tx) => {
      const created = await tx.progressEntry.create({
        data: {
          activityId: activity.id,
          boqItemId: data.boqItemId || activity.wbsNode.boqItems[0]?.id || null,
          date: new Date(data.date),
          qtyExecuted,
          percent,
          notes: body.overrideReason
            ? `${data.notes || ""} [Overrun Reason: ${body.overrideReason}]`.trim()
            : data.notes,
          enteredBy: user.id,
          status: "SUBMITTED",
          dprId: body.dprId || null,
        },
      });

      const newStatus = percent >= 100 ? "COMPLETED" : percent > 0 ? "IN_PROGRESS" : activity.status;
      if (newStatus !== activity.status) {
        await tx.activity.update({
          where: { id: activity.id },
          data: { status: newStatus },
        });
      }

      return created;
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "RECORD_PROGRESS",
      entity: "ProgressEntry",
      entityId: entry.id,
      after: entry,
    });

    return NextResponse.json({ data: entry }, { status: 201 });
  } catch (error) {
    console.error("Error recording progress:", error);
    return NextResponse.json({ error: "Failed to record progress" }, { status: 500 });
  }
}
