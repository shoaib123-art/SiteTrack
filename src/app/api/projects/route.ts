import { NextRequest, NextResponse } from "next/server";
import { Prisma, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { projectSchema } from "@/lib/validations";

// GET /api/projects - List projects for current user's tenant
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";

    const where: Prisma.ProjectWhereInput = {
      tenantId: user.tenantId,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
        { client: { contains: search, mode: "insensitive" } },
      ];
    }

    if (status) {
      where.status = status as ProjectStatus;
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          _count: {
            select: {
              sites: true,
              members: true,
              milestones: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    return NextResponse.json({
      data: projects,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error listing projects:", error);
    return NextResponse.json(
      { error: "Failed to list projects" },
      { status: 500 }
    );
  }
}

// POST /api/projects - Create a new project
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const body = await req.json();
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Check for duplicate project code within tenant
    const existingProject = await prisma.project.findUnique({
      where: {
        tenantId_code: {
          tenantId: user.tenantId,
          code: data.code,
        },
      },
    });

    if (existingProject) {
      return NextResponse.json(
        { error: "A project with this code already exists" },
        { status: 409 }
      );
    }

    const project = await prisma.project.create({
      data: {
        tenantId: user.tenantId,
        name: data.name,
        code: data.code,
        client: data.client,
        consultant: data.consultant,
        contractor: data.contractor,
        fundingSource: data.fundingSource,
        contractNumber: data.contractNumber,
        contractType: data.contractType,
        contractValue: data.contractValue,
        currency: data.currency,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        location: data.location,
        district: data.district,
        province: data.province,
        scopeOfWork: data.scopeOfWork,
        status: "PLANNING",
      },
      include: {
        _count: {
          select: {
            sites: true,
            members: true,
            milestones: true,
          },
        },
      },
    });

    // Add the creator as a project member with PROJECT_MANAGER role
    await prisma.projectMember.create({
      data: {
        projectId: project.id,
        userId: user.id,
        role: "PROJECT_MANAGER",
      },
    });

    return NextResponse.json({ data: project }, { status: 201 });
  } catch (error) {
    console.error("Error creating project:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 }
    );
  }
}
