import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/dprs - List DPRs across all tenant projects/sites
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const siteId = searchParams.get("siteId");
    const status = searchParams.get("status");

    const where: Record<string, unknown> = {
      site: {
        project: { tenantId: user.tenantId },
        ...(projectId ? { projectId } : {}),
      },
      ...(siteId ? { siteId } : {}),
      ...(status ? { status } : {}),
    };

    const dprs = await prisma.dPR.findMany({
      where,
      include: {
        site: {
          select: {
            id: true,
            name: true,
            code: true,
            project: { select: { id: true, name: true, code: true } },
          },
        },
        author: { select: { id: true, name: true, email: true } },
        _count: {
          select: { photos: true, manpower: true, equipment: true },
        },
      },
      orderBy: { date: "desc" },
      take: 100,
    });

    return NextResponse.json({ data: dprs });
  } catch (error) {
    console.error("Error listing DPRs:", error);
    return NextResponse.json({ error: "Failed to list DPRs" }, { status: 500 });
  }
}
