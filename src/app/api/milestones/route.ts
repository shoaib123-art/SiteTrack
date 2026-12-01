import { NextRequest, NextResponse } from "next/server";
import { MilestoneStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/milestones - List milestones across tenant projects
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");

    const milestones = await prisma.milestone.findMany({
      where: {
        project: { tenantId: user.tenantId },
        ...(projectId ? { projectId } : {}),
        ...(status ? { status: status as MilestoneStatus } : {}),
      },
      include: {
        project: { select: { id: true, name: true, code: true } },
      },
      orderBy: { dueDate: "asc" },
    });

    return NextResponse.json({ data: milestones });
  } catch (error) {
    console.error("Error listing milestones:", error);
    return NextResponse.json({ error: "Failed to list milestones" }, { status: 500 });
  }
}
