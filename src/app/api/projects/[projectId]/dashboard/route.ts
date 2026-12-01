import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/dashboard
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      include: {
        sites: { select: { id: true, name: true, status: true } },
        milestones: true,
        issues: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [activities, latestBOQ, todayDprs, todayAttendances, recentLogs] =
      await Promise.all([
        prisma.activity.findMany({
          where: { wbsNode: { projectId } },
          include: {
            wbsNode: {
              include: {
                boqItems: true,
              },
            },
            progressEntries: {
              where: { status: { in: ["SUBMITTED", "VERIFIED", "APPROVED"] } },
            },
          },
        }),
        prisma.bOQVersion.findFirst({
          where: { projectId, status: "COMMITTED" },
          orderBy: { version: "desc" },
          include: { items: true },
        }),
        prisma.dPR.count({
          where: {
            site: { projectId },
            date: { gte: startOfToday },
          },
        }),
        prisma.attendance.count({
          where: {
            site: { projectId },
            date: { gte: startOfToday },
          },
        }),
        prisma.auditLog.findMany({
          where: { tenantId: user.tenantId },
          orderBy: { timestamp: "desc" },
          take: 10,
        }),
      ]);

    const totalBudget = latestBOQ
      ? latestBOQ.items.reduce((acc, item) => acc + Number(item.amount), 0)
      : Number(project.contractValue || 0);

    let earnedValue = 0;
    let weightedProgressSum = 0;
    let totalWeight = 0;
    let delayedActivitiesCount = 0;

    for (const act of activities) {
      const boqItems = act.wbsNode.boqItems;
      const itemBudget = boqItems.reduce((s, i) => s + Number(i.amount), 0);
      const boqQty = boqItems.reduce((s, i) => s + Number(i.quantity), 0);
      const execQty = act.progressEntries.reduce(
        (s, e) => s + Number(e.qtyExecuted || 0),
        0
      );
      const avgPct =
        boqQty > 0
          ? Math.min(100, (execQty / boqQty) * 100)
          : act.progressEntries.reduce((s, e) => Math.max(s, e.percent || 0), 0);

      earnedValue += (avgPct / 100) * itemBudget;
      const weight = act.wbsNode.weight || (totalBudget > 0 ? (itemBudget / totalBudget) * 100 : 1);
      weightedProgressSum += avgPct * weight;
      totalWeight += weight;

      if (act.plannedFinish && act.plannedFinish < now && avgPct < 100) {
        delayedActivitiesCount++;
      }
    }

    const physicalProgress =
      totalWeight > 0 ? Math.round((weightedProgressSum / totalWeight) * 100) / 100 : 0;
    const financialProgress =
      totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 10000) / 100 : 0;

    const totalSites = project.sites.length;
    const dprSubmissionRate =
      totalSites > 0 ? Math.round((todayDprs / totalSites) * 100) : 0;

    const milestoneSummary = {
      total: project.milestones.length,
      completed: project.milestones.filter((m) => m.status === "COMPLETED").length,
      overdue: project.milestones.filter((m) => m.status === "OVERDUE").length,
      pending: project.milestones.filter(
        (m) => m.status === "PENDING" || m.status === "IN_PROGRESS"
      ).length,
    };

    return NextResponse.json({
      data: {
        project: {
          id: project.id,
          name: project.name,
          code: project.code,
          status: project.status,
          currency: project.currency,
        },
        physicalProgress,
        financialProgress,
        totalBudget,
        earnedValue,
        delayedActivitiesCount,
        totalActivities: activities.length,
        totalSites,
        todayDprs,
        dprSubmissionRate,
        todayAttendances,
        milestoneSummary,
        openIssues: project.issues,
        recentActivity: recentLogs,
      },
    });
  } catch (error) {
    console.error("Error loading project dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load project dashboard" },
      { status: 500 }
    );
  }
}
