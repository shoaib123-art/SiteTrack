import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { staffSchema } from "@/lib/validations";
import { logAudit } from "@/lib/audit";

// GET /api/staff - List tenant staff directory
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const orgType = searchParams.get("organisationType");
    const search = searchParams.get("search") || "";

    const where: Record<string, unknown> = {
      tenantId: user.tenantId,
      ...(orgType ? { organisationType: orgType } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { designation: { contains: search, mode: "insensitive" } },
              { organisation: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const staff = await prisma.staffProfile.findMany({
      where,
      include: {
        assignments: {
          include: {
            project: { select: { id: true, name: true, code: true } },
            site: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: staff });
  } catch (error) {
    console.error("Error listing staff:", error);
    return NextResponse.json({ error: "Failed to list staff" }, { status: 500 });
  }
}

// POST /api/staff - Create tenant staff profile
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const parsed = staffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const staff = await prisma.staffProfile.create({
      data: {
        tenantId: user.tenantId,
        name: parsed.data.name,
        designation: parsed.data.designation,
        organisation: parsed.data.organisation,
        organisationType: parsed.data.organisationType,
        phone: parsed.data.phone,
        email: parsed.data.email,
        qualification: parsed.data.qualification,
        status: "ACTIVE",
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "CREATE",
      entity: "StaffProfile",
      entityId: staff.id,
      after: staff,
    });

    return NextResponse.json({ data: staff }, { status: 201 });
  } catch (error) {
    console.error("Error creating staff:", error);
    return NextResponse.json({ error: "Failed to create staff" }, { status: 500 });
  }
}
