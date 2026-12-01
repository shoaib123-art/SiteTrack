import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { attendanceSchema } from "@/lib/validations";
import { isWithinGeofence } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

// POST /api/attendance/check-in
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

    const { siteId, latitude, longitude, accuracy, selfieUrl } = parsed.data;

    // Verify site belongs to tenant
    const site = await prisma.site.findFirst({
      where: { id: siteId, project: { tenantId: user.tenantId } },
      include: { project: { select: { id: true } } },
    });

    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    // Verify user is assigned to project (or is ORG_ADMIN/SUPER_ADMIN/PROJECT_MANAGER)
    const membership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: site.project.id, userId: user.id },
      },
    });
    if (
      !membership &&
      !["ORG_ADMIN", "SUPER_ADMIN"].includes(user.role)
    ) {
      return NextResponse.json(
        { error: "You are not assigned to this project/site" },
        { status: 403 }
      );
    }

    const checkInTime = body.offlineTimestamp ? new Date(body.offlineTimestamp) : new Date();
    const dateOnly = new Date(checkInTime);
    dateOnly.setUTCHours(0, 0, 0, 0);

    // Check if already checked in today
    const existing = await prisma.attendance.findUnique({
      where: {
        userId_siteId_date: {
          userId: user.id,
          siteId,
          date: dateOnly,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Already checked in at this site today", data: existing },
        { status: 409 }
      );
    }

    // Geofence validation
    let geofenceOk = true;
    if (site.latitude !== null && site.longitude !== null) {
      geofenceOk = isWithinGeofence(
        latitude,
        longitude,
        site.latitude,
        site.longitude,
        site.geofenceRadius || 100
      );
    }

    // Anti-spoofing checks
    const flags: string[] = [];
    if (!geofenceOk) flags.push("OUTSIDE_GEOFENCE");
    if (accuracy > 150) flags.push("LOW_GPS_ACCURACY");
    if (body.mockLocation === true) flags.push("MOCK_LOCATION_DETECTED");

    const recentAttendance = await prisma.attendance.findFirst({
      where: { userId: user.id },
      orderBy: { checkIn: "desc" },
    });
    if (
      recentAttendance &&
      recentAttendance.latIn === latitude &&
      recentAttendance.lngIn === longitude
    ) {
      flags.push("IDENTICAL_COORDINATES");
    }

    const attendance = await prisma.attendance.create({
      data: {
        userId: user.id,
        siteId,
        date: dateOnly,
        checkIn: checkInTime,
        latIn: latitude,
        lngIn: longitude,
        accuracyIn: accuracy,
        geofenceOk,
        selfieUrl: selfieUrl ?? null,
        flags: flags.length > 0 ? flags : undefined,
      },
      include: {
        site: { select: { id: true, name: true, code: true } },
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CHECK_IN",
      entity: "Attendance",
      entityId: attendance.id,
      after: { siteId, geofenceOk, flags },
    });

    return NextResponse.json({ data: attendance }, { status: 201 });
  } catch (error) {
    console.error("Error checking in:", error);
    return NextResponse.json({ error: "Failed to check in" }, { status: 500 });
  }
}
