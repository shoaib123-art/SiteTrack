import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { attendanceSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

// POST /api/attendance/check-out
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const parsed = attendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { siteId, latitude, longitude, accuracy } = parsed.data;
    const checkOutTime = body.offlineTimestamp ? new Date(body.offlineTimestamp) : new Date();
    const dateOnly = new Date(checkOutTime);
    dateOnly.setUTCHours(0, 0, 0, 0);

    const existing = await prisma.attendance.findFirst({
      where: {
        userId: user.id,
        siteId,
        date: dateOnly,
        site: { project: { tenantId: user.tenantId } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "No check-in record found for today at this site" },
        { status: 404 }
      );
    }

    if (existing.checkOut) {
      return NextResponse.json(
        { error: "Already checked out today", data: existing },
        { status: 409 }
      );
    }

    const updated = await prisma.attendance.update({
      where: { id: existing.id },
      data: {
        checkOut: checkOutTime,
        latOut: latitude,
        lngOut: longitude,
        accuracyOut: accuracy,
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CHECK_OUT",
      entity: "Attendance",
      entityId: updated.id,
      after: { siteId, checkOut: updated.checkOut },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("Error checking out:", error);
    return NextResponse.json({ error: "Failed to check out" }, { status: 500 });
  }
}
