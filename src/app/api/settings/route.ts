import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";

// GET /api/settings - Get user, tenant & subscription settings
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const [dbUser, tenant, subscription, projectCount, userCount] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: user.id },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
            role: true,
            twoFactorEnabled: true,
          },
        }),
        prisma.tenant.findUnique({
          where: { id: user.tenantId },
        }),
        prisma.subscription.findFirst({
          where: { tenantId: user.tenantId },
          orderBy: { createdAt: "desc" },
        }),
        prisma.project.count({ where: { tenantId: user.tenantId } }),
        prisma.user.count({ where: { tenantId: user.tenantId } }),
      ]);

    return NextResponse.json({
      data: {
        user: dbUser,
        tenant,
        subscription,
        usage: { projects: projectCount, users: userCount },
      },
    });
  } catch (error) {
    console.error("Error loading settings:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

// PATCH /api/settings - Update profile or organisation branding
export async function PATCH(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const { section } = body;

    if (section === "profile") {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.twoFactorEnabled !== undefined
            ? { twoFactorEnabled: Boolean(body.twoFactorEnabled) }
            : {}),
        },
        select: { id: true, name: true, email: true, phone: true, twoFactorEnabled: true },
      });
      return NextResponse.json({ data: updated });
    }

    if (section === "organisation") {
      if (!["ORG_ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return NextResponse.json(
          { error: "Only Organisation Admins can update tenant settings" },
          { status: 403 }
        );
      }
      const updated = await prisma.tenant.update({
        where: { id: user.tenantId },
        data: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.primaryColor ? { primaryColor: body.primaryColor } : {}),
          ...(body.settings ? { settings: body.settings } : {}),
        },
      });
      await logAudit({
        tenantId: user.tenantId,
        actorId: user.id,
        action: "UPDATE_TENANT_SETTINGS",
        entity: "Tenant",
        entityId: user.tenantId,
        after: updated,
      });
      return NextResponse.json({ data: updated });
    }

    return NextResponse.json({ error: "Invalid settings section" }, { status: 400 });
  } catch (error) {
    console.error("Error updating settings:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
