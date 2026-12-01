import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/reports/progress?project=&format=xlsx|json
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("project");
    const format = searchParams.get("format") || "json";

    if (!projectId) {
      return NextResponse.json({ error: "project query param is required" }, { status: 400 });
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      include: {
        tenant: { select: { name: true } },
        boqVersions: {
          where: { status: "COMMITTED" },
          orderBy: { version: "desc" },
          take: 1,
          include: {
            items: {
              include: {
                wbsNode: {
                  include: {
                    activities: {
                      include: {
                        progressEntries: {
                          where: { status: { in: ["SUBMITTED", "VERIFIED", "APPROVED"] } },
                        },
                      },
                    },
                  },
                },
              },
              orderBy: { itemNo: "asc" },
            },
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const items = project.boqVersions[0]?.items || [];
    const rows = items.map((item) => {
      const boqQty = Number(item.quantity);
      const rate = Number(item.rate);
      const budgetedAmount = Number(item.amount);
      const entries = item.wbsNode?.activities[0]?.progressEntries || [];
      const executedQty = entries.reduce((s, e) => s + Number(e.qtyExecuted || 0), 0);
      const balanceQty = boqQty - executedQty;
      const percentComplete = boqQty > 0 ? Math.round((executedQty / boqQty) * 10000) / 100 : 0;
      const earnedValue = Math.round(executedQty * rate * 100) / 100;

      return {
        "Item No": item.itemNo,
        Description: item.description,
        Unit: item.unit,
        "BOQ Qty": boqQty,
        "Executed Qty": executedQty,
        "Balance Qty": balanceQty,
        "% Complete": percentComplete,
        Rate: rate,
        "Budgeted Amount": budgetedAmount,
        "Earned Value": earnedValue,
        Variance: earnedValue - budgetedAmount,
      };
    });

    if (format === "xlsx") {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, "Progress Comparison");
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${project.code}-progress-report.xlsx"`,
        },
      });
    }

    return NextResponse.json({
      data: {
        organisation: project.tenant.name,
        project: {
          id: project.id,
          name: project.name,
          code: project.code,
          currency: project.currency,
        },
        generatedAt: new Date().toISOString(),
        rows,
      },
    });
  } catch (error) {
    console.error("Error generating progress report:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
