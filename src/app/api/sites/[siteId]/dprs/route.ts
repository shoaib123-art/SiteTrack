import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { dprSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

type RouteParams = { params: Promise<{ siteId: string }> };

// GET /api/sites/[siteId]/dprs
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { siteId } = await params;

    const site = await prisma.site.findFirst({
      where: { id: siteId, project: { tenantId: user.tenantId } },
      select: { id: true },
    });
    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const status = searchParams.get("status");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: Record<string, unknown> = { siteId };
    if (status) where.status = status;
    if (from || to) {
      where.date = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    const [dprs, total] = await Promise.all([
      prisma.dPR.findMany({
        where,
        include: {
          author: { select: { id: true, name: true, email: true } },
          _count: {
            select: { manpower: true, equipment: true, materials: true, photos: true },
          },
        },
        orderBy: { date: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.dPR.count({ where }),
    ]);

    return NextResponse.json({
      data: dprs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Error listing DPRs:", error);
    return NextResponse.json({ error: "Failed to list DPRs" }, { status: 500 });
  }
}

// POST /api/sites/[siteId]/dprs - Create DPR (supports offline idempotent sync)
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { siteId } = await params;

    const site = await prisma.site.findFirst({
      where: { id: siteId, project: { tenantId: user.tenantId } },
      select: { id: true, projectId: true, name: true },
    });
    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = dprSchema.safeParse({ ...body, siteId });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const dprDate = new Date(data.date);
    dprDate.setUTCHours(0, 0, 0, 0);

    // Check for existing DPR for same site+date (idempotency & 1-per-site-per-day rule)
    const existing = await prisma.dPR.findUnique({
      where: { siteId_date: { siteId, date: dprDate } },
    });

    if (existing) {
      if (body.clientSyncId) {
        // Idempotent offline sync: return conflict notice if text differs
        return NextResponse.json(
          {
            data: existing,
            conflict: existing.notes !== data.notes,
            message: "DPR already exists for this site and date",
          },
          { status: 200 }
        );
      }
      return NextResponse.json(
        { error: "A DPR already exists for this site on this date" },
        { status: 409 }
      );
    }

    const lastDpr = await prisma.dPR.findFirst({
      where: { siteId },
      orderBy: { reportNumber: "desc" },
      select: { reportNumber: true },
    });
    const nextReportNumber = (lastDpr?.reportNumber ?? 0) + 1;
    const isSubmitting = body.submit === true;

    const dpr = await prisma.$transaction(async (tx) => {
      const created = await tx.dPR.create({
        data: {
          siteId,
          date: dprDate,
          authorId: user.id,
          reportNumber: nextReportNumber,
          status: isSubmitting ? "SUBMITTED" : "DRAFT",
          weather: data.weather,
          temperature: data.temperature ? parseFloat(data.temperature) : null,
          notes: data.notes,
          planForTomorrow: data.planForTomorrow,
          submittedAt: isSubmitting ? new Date() : null,
          manpower: data.manpower?.length
            ? {
                create: data.manpower.map((m) => ({
                  trade: m.trade,
                  count: m.count,
                  hours: m.hours,
                })),
              }
            : undefined,
          equipment: data.equipment?.length
            ? {
                create: data.equipment.map((e) => ({
                  equipment: e.equipment,
                  count: e.count,
                  hoursUsed: e.hoursUsed,
                  remarks: e.remarks,
                })),
              }
            : undefined,
          materials: data.materials?.length
            ? {
                create: data.materials.map((mat) => ({
                  material: mat.material,
                  unit: mat.unit,
                  quantityReceived: mat.quantityReceived,
                  quantityUsed: mat.quantityUsed,
                  remarks: mat.remarks,
                })),
              }
            : undefined,
        },
        include: {
          manpower: true,
          equipment: true,
          materials: true,
          author: { select: { id: true, name: true, email: true } },
        },
      });

      if (data.workExecuted?.length) {
        for (const work of data.workExecuted) {
          await tx.progressEntry.create({
            data: {
              activityId: work.activityId,
              date: dprDate,
              qtyExecuted: work.qtyExecuted,
              percent: work.percent,
              notes: work.notes,
              enteredBy: user.id,
              status: isSubmitting ? "SUBMITTED" : "DRAFT",
              dprId: created.id,
            },
          });
        }
      }

      return created;
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: isSubmitting ? "SUBMIT_DPR" : "CREATE_DPR",
      entity: "DPR",
      entityId: dpr.id,
      after: { siteId, reportNumber: dpr.reportNumber, status: dpr.status },
    });

    return NextResponse.json({ data: dpr }, { status: 201 });
  } catch (error) {
    console.error("Error creating DPR:", error);
    return NextResponse.json({ error: "Failed to create DPR" }, { status: 500 });
  }
}
