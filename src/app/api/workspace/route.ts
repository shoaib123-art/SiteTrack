import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/workspace - Fetch cloud workspace snapshot (projects, sites, BOQ, staff, DPRs, photos, active draft) for the signed-in user's tenant
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const tenant = await prisma.tenant.findUnique({
      where: { id: user.tenantId },
      select: { id: true, settings: true, updatedAt: true },
    });

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const settings = (tenant.settings as Record<string, unknown> | null) || {};
    const workspace =
      (settings.workspace as Record<string, unknown> | undefined) || null;
    const updatedAt =
      (settings.workspaceUpdatedAt as string | undefined) ||
      tenant.updatedAt.toISOString();

    return NextResponse.json({
      data: {
        tenantId: user.tenantId,
        email: user.email,
        workspace,
        updatedAt,
      },
    });
  } catch (error) {
    console.error("Error loading workspace:", error);
    return NextResponse.json(
      { error: "Failed to load workspace" },
      { status: 500 }
    );
  }
}

// PUT /api/workspace - Persist complete workspace snapshot to PostgreSQL by tenantId
export async function PUT(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const workspace = body?.workspace as Record<string, unknown> | undefined;

    if (!workspace || typeof workspace !== "object") {
      return NextResponse.json(
        { error: "Invalid workspace payload" },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: user.tenantId },
      select: { settings: true },
    });

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const existingSettings =
      (tenant.settings as Record<string, unknown> | null) || {};
    const nowIso = new Date().toISOString();

    const nextSettings = {
      ...existingSettings,
      workspace: {
        ...workspace,
        updatedAt: nowIso,
      },
      workspaceUpdatedAt: nowIso,
      lastSyncedByEmail: user.email,
    } as Prisma.InputJsonValue;

    await prisma.tenant.update({
      where: { id: user.tenantId },
      data: { settings: nextSettings },
    });

    return NextResponse.json({
      data: {
        tenantId: user.tenantId,
        updatedAt: nowIso,
      },
    });
  } catch (error) {
    console.error("Error saving workspace:", error);
    return NextResponse.json(
      { error: "Failed to save workspace" },
      { status: 500 }
    );
  }
}
