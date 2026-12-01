import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validations";
import { SUBSCRIPTION_PLANS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Validate input
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, email, password, organisationName } = parsed.data;

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create slug from organisation name
    const slug = organisationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    // Ensure slug is unique
    const existingTenant = await prisma.tenant.findUnique({
      where: { slug },
    });

    const finalSlug = existingTenant
      ? `${slug}-${Date.now().toString(36)}`
      : slug;

    // Create tenant, user, and subscription in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create the tenant
      const tenant = await tx.tenant.create({
        data: {
          name: organisationName,
          slug: finalSlug,
          plan: "FREE_TRIAL",
          status: "ACTIVE",
        },
      });

      // 2. Create the user with ORG_ADMIN role
      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          name,
          email,
          password: hashedPassword,
          role: "ORG_ADMIN",
          status: "ACTIVE",
        },
      });

      // 3. Create the subscription with FREE_TRIAL plan (14 days)
      const trialPlan = SUBSCRIPTION_PLANS.FREE_TRIAL;
      const now = new Date();
      const trialEnd = new Date(now.getTime() + trialPlan.durationDays * 24 * 60 * 60 * 1000);

      const subscription = await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          plan: "FREE_TRIAL",
          status: "TRIALING",
          currentPeriodStart: now,
          currentPeriodEnd: trialEnd,
          maxProjects: trialPlan.maxProjects,
          maxUsers: trialPlan.maxUsers,
          maxStorageMb: trialPlan.maxStorageMb,
          aiCredits: trialPlan.aiCredits,
        },
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          tenantId: user.tenantId,
          status: user.status,
        },
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          plan: tenant.plan,
        },
        subscription: {
          id: subscription.id,
          plan: subscription.plan,
          status: subscription.status,
          trialEndsAt: trialEnd.toISOString(),
        },
      };
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "An error occurred during registration" },
      { status: 500 }
    );
  }
}
