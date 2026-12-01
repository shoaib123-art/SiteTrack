import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

// GET /api/attendance - List attendance records across tenant sites
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date");
    const siteId = searchParams.get("siteId");

    const where: Record<string, unknown> = {
      site: { project: { tenantId: user.tenantId } },
      ...(siteId ? { siteId } : {}),
    };

    if (dateParam) {
      const start = new Date(dateParam);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      where.date = { gte: start, lt: end };
    }

    const attendances = await prisma.attendance.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        site: {
          select: {
            id: true,
            name: true,
            code: true,
            project: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { checkIn: "desc" },
      take: 200,
    });

    return NextResponse.json({ data: attendances });
  } catch (error) {
    console.error("Error listing attendance:", error);
    return NextResponse.json({ error: "Failed to list attendance" }, { status: 500 });
  }
}

// PATCH /api/attendance - Manual correction with mandatory reason & audit trail
export async function PATCH(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const { id, checkIn, checkOut, geofenceOk, correctionReason } = body;

    if (!id || !correctionReason) {
      return NextResponse.json(
        { error: "Attendance ID and correctionReason are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.attendance.findFirst({
      where: {
        id,
        site: { project: { tenantId: user.tenantId } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Attendance record not found" }, { status: 404 });
    }

    const updated = await prisma.attendance.update({
      where: { id },
      data: {
        ...(checkIn ? { checkIn: new Date(checkIn) } : {}),
        ...(checkOut ? { checkOut: new Date(checkOut) } : {}),
        ...(geofenceOk !== undefined ? { geofenceOk } : {}),
        manualCorrection: true,
        correctionReason,
        correctedBy: user.id,
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "MANUAL_ATTENDANCE_CORRECTION",
      entity: "Attendance",
      entityId: id,
      before: existing,
      after: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error correcting attendance:", error);
    return NextResponse.json({ error: "Failed to correct attendance" }, { status: 500 });
  }
}
