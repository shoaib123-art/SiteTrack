import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/dashboard - Portfolio overview across all tenant projects & sites
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [projects, totalSites, todayDprs, todayAttendances, recentLogs] =
      await Promise.all([
        prisma.project.findMany({
          where: { tenantId: user.tenantId, status: { not: "CLOSED" } },
          include: {
            _count: { select: { sites: true, milestones: true, issues: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        }),
        prisma.site.count({
          where: { project: { tenantId: user.tenantId }, status: "ACTIVE" },
        }),
        prisma.dPR.count({
          where: {
            site: { project: { tenantId: user.tenantId } },
            date: { gte: startOfToday },
          },
        }),
        prisma.attendance.count({
          where: {
            site: { project: { tenantId: user.tenantId } },
            date: { gte: startOfToday },
          },
        }),
        prisma.auditLog.findMany({
          where: { tenantId: user.tenantId },
          orderBy: { timestamp: "desc" },
          take: 10,
        }),
      ]);

    return NextResponse.json({
      data: {
        totalProjects: projects.length,
        activeSites: totalSites,
        todayDprs,
        todayAttendances,
        projects,
        recentActivity: recentLogs,
      },
    });
  } catch (error) {
    console.error("Error loading portfolio dashboard:", error);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
