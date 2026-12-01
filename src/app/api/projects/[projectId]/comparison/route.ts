import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

type RouteParams = { params: Promise<{ projectId: string }> };

// GET /api/projects/[projectId]/comparison - BOQ vs Actual comparison
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true, name: true, code: true, currency: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const latestBOQ = await prisma.bOQVersion.findFirst({
      where: { projectId, status: "COMMITTED" },
      orderBy: { version: "desc" },
      include: {
        items: {
          include: {
            wbsNode: {
              include: {
                parent: { select: { id: true, name: true, code: true } },
                activities: {
                  include: {
                    progressEntries: {
                      where: { status: { in: ["SUBMITTED", "VERIFIED", "APPROVED"] } },
                    },
                  },
                },
              },
            },
            progressEntries: {
              where: { status: { in: ["SUBMITTED", "VERIFIED", "APPROVED"] } },
            },
          },
          orderBy: { itemNo: "asc" },
        },
      },
    });

    if (!latestBOQ) {
      return NextResponse.json({
        data: {
          project,
          summary: {
            totalBudgetedCost: 0,
            totalEarnedValue: 0,
            overallPercentComplete: 0,
            totalVariance: 0,
            overrunCount: 0,
            delayedCount: 0,
          },
          items: [],
          sections: [],
        },
      });
    }

    const now = new Date();
    let totalBudgetedCost = 0;
    let totalEarnedValue = 0;
    let overrunCount = 0;
    let delayedCount = 0;

    const sectionMap = new Map<
      string,
      {
        sectionName: string;
        budgetedCost: number;
        earnedValue: number;
        variance: number;
        itemCount: number;
      }
    >();

    const rows = latestBOQ.items.map((item) => {
      const boqQty = Number(item.quantity);
      const rate = Number(item.rate);
      const budgetedCost = Number(item.amount);

      const act = item.wbsNode?.activities[0];
      const itemEntries =
        item.progressEntries.length > 0
          ? item.progressEntries
          : act?.progressEntries || [];

      const executedQty = itemEntries.reduce(
        (s, e) => s + Number(e.qtyExecuted || 0),
        0
      );
      const balanceQty = boqQty - executedQty;
      const percentComplete =
        boqQty > 0
          ? Math.round((executedQty / boqQty) * 10000) / 100
          : itemEntries.reduce((s, e) => Math.max(s, e.percent || 0), 0);

      const earnedValue = Math.round(executedQty * rate * 100) / 100;
      const variance = Math.round((earnedValue - budgetedCost) * 100) / 100;

      const isOverrun = executedQty > boqQty;
      const isDelayed = Boolean(
        act?.plannedStart && act.plannedStart < now && executedQty === 0
      );

      if (isOverrun) overrunCount++;
      if (isDelayed) delayedCount++;

      totalBudgetedCost += budgetedCost;
      totalEarnedValue += earnedValue;

      const sectionName = item.wbsNode?.parent?.name || "General";
      const sec = sectionMap.get(sectionName) || {
        sectionName,
        budgetedCost: 0,
        earnedValue: 0,
        variance: 0,
        itemCount: 0,
      };
      sec.budgetedCost += budgetedCost;
      sec.earnedValue += earnedValue;
      sec.variance = sec.earnedValue - sec.budgetedCost;
      sec.itemCount += 1;
      sectionMap.set(sectionName, sec);

      return {
        id: item.id,
        itemNo: item.itemNo,
        description: item.description,
        section: sectionName,
        unit: item.unit,
        boqQty,
        executedQty,
        balanceQty,
        percentComplete,
        rate,
        budgetedCost,
        earnedValue,
        variance,
        isOverrun,
        isDelayed,
        activityId: act?.id || null,
      };
    });

    const overallPercentComplete =
      totalBudgetedCost > 0
        ? Math.round((totalEarnedValue / totalBudgetedCost) * 10000) / 100
        : 0;

    return NextResponse.json({
      data: {
        project,
        boqVersion: latestBOQ.version,
        summary: {
          totalBudgetedCost,
          totalEarnedValue,
          overallPercentComplete,
          totalVariance: totalEarnedValue - totalBudgetedCost,
          overrunCount,
          delayedCount,
        },
        sections: Array.from(sectionMap.values()),
        items: rows,
      },
    });
  } catch (error) {
    console.error("Error computing BOQ comparison:", error);
    return NextResponse.json({ error: "Failed to compute comparison" }, { status: 500 });
  }
}
