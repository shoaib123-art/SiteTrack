import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";
import { WORK_SECTIONS } from "@/lib/constants";

type RouteParams = { params: Promise<{ projectId: string; boqId: string }> };

interface MappingConfig {
  itemNo: string;
  description: string;
  unit: string;
  quantity: string;
  rate: string;
  amount: string;
  remarks?: string;
}

function inferWorkSection(description: string): string {
  const lower = description.toLowerCase();
  if (lower.includes("excavat") || lower.includes("earth") || lower.includes("backfill")) return "Earthwork";
  if (lower.includes("concrete") || lower.includes("pcc") || lower.includes("rcc")) return "Concrete";
  if (lower.includes("rebar") || lower.includes("steel") || lower.includes("reinforce")) return "Reinforcement";
  if (lower.includes("formwork") || lower.includes("shutter")) return "Formwork";
  if (lower.includes("brick") || lower.includes("masonry") || lower.includes("block")) return "Masonry";
  if (lower.includes("plaster") || lower.includes("render")) return "Plastering";
  if (lower.includes("tile") || lower.includes("floor") || lower.includes("marble")) return "Flooring";
  if (lower.includes("paint") || lower.includes("distemper")) return "Painting";
  if (lower.includes("plumb") || lower.includes("pipe") || lower.includes("sanitary")) return "Plumbing";
  if (lower.includes("electr") || lower.includes("cable") || lower.includes("switch")) return "Electrical";
  if (lower.includes("roof") || lower.includes("slab") || lower.includes("waterproof")) return "Roofing";
  return WORK_SECTIONS[0];
}

// POST /api/projects/[projectId]/boq/[boqId]/commit
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId, boqId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true, name: true, code: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const boqVersion = await prisma.bOQVersion.findFirst({
      where: { id: boqId, projectId },
    });
    if (!boqVersion) {
      return NextResponse.json({ error: "BOQ version not found" }, { status: 404 });
    }

    const body = await req.json();
    const mapping = body.mapping as MappingConfig | undefined;
    const customItems = body.items as Array<{
      itemNo: string;
      description: string;
      unit: string;
      quantity: number;
      rate: number;
      amount?: number;
      remarks?: string;
      section?: string;
    }> | undefined;

    const storedJson = (boqVersion.mappingJson as Record<string, unknown>) || {};
    const rawRows = (storedJson.rawRows as Record<string, unknown>[]) || [];

    const normalizedItems: Array<{
      itemNo: string;
      description: string;
      unit: string;
      quantity: number;
      rate: number;
      amount: number;
      remarks: string;
      section: string;
      warnings: string[];
    }> = [];

    const seenItemNos = new Set<string>();

    if (Array.isArray(customItems) && customItems.length > 0) {
      for (const item of customItems) {
        const qty = Number(item.quantity) || 0;
        const rate = Number(item.rate) || 0;
        const amount = item.amount !== undefined ? Number(item.amount) : qty * rate;
        const warnings: string[] = [];
        if (!item.unit) warnings.push("Missing unit");
        if (qty <= 0) warnings.push("Zero or negative quantity");
        if (Math.abs(qty * rate - amount) > 1) warnings.push("Rate × Qty ≠ Amount");
        if (seenItemNos.has(item.itemNo)) warnings.push("Duplicate item number");
        seenItemNos.add(item.itemNo);

        normalizedItems.push({
          itemNo: String(item.itemNo || "").trim(),
          description: String(item.description || "").trim(),
          unit: String(item.unit || "LS").trim(),
          quantity: qty,
          rate,
          amount,
          remarks: item.remarks || "",
          section: item.section || inferWorkSection(item.description || ""),
          warnings,
        });
      }
    } else if (mapping && rawRows.length > 0) {
      for (const row of rawRows) {
        const itemNo = String(row[mapping.itemNo] ?? "").trim();
        const description = String(row[mapping.description] ?? "").trim();
        const unit = String(row[mapping.unit] ?? "").trim();
        const qty = parseFloat(String(row[mapping.quantity] ?? "0").replace(/,/g, "")) || 0;
        const rate = parseFloat(String(row[mapping.rate] ?? "0").replace(/,/g, "")) || 0;
        const rawAmt = parseFloat(String(row[mapping.amount] ?? "").replace(/,/g, ""));
        const amount = Number.isFinite(rawAmt) ? rawAmt : qty * rate;
        const remarks = mapping.remarks ? String(row[mapping.remarks] ?? "").trim() : "";

        if (!description) continue;
        // Skip pure subtotal rows
        if (description.toLowerCase().startsWith("total") && qty === 0) continue;

        const warnings: string[] = [];
        if (!unit) warnings.push("Missing unit");
        if (qty <= 0) warnings.push("Zero or negative quantity");
        if (qty > 0 && rate > 0 && Math.abs(qty * rate - amount) > 1) {
          warnings.push("Rate × Qty ≠ Amount");
        }
        if (itemNo && seenItemNos.has(itemNo)) {
          warnings.push("Duplicate item number");
        }
        if (itemNo) seenItemNos.add(itemNo);

        normalizedItems.push({
          itemNo: itemNo || `ITEM-${normalizedItems.length + 1}`,
          description,
          unit: unit || "LS",
          quantity: qty,
          rate,
          amount,
          remarks,
          section: inferWorkSection(description),
          warnings,
        });
      }
    } else {
      return NextResponse.json(
        { error: "Column mapping or items array is required" },
        { status: 400 }
      );
    }

    const totalBoqAmount = normalizedItems.reduce((sum, i) => sum + i.amount, 0);

    const committed = await prisma.$transaction(async (tx) => {
      // Clear previous items if re-committing this version
      await tx.bOQItem.deleteMany({ where: { boqVersionId: boqId } });

      // Ensure root WBS node exists for project
      let rootNode = await tx.wBSNode.findFirst({
        where: { projectId, parentId: null, type: "PROJECT" },
      });
      if (!rootNode) {
        rootNode = await tx.wBSNode.create({
          data: {
            projectId,
            code: project.code || "PRJ-01",
            name: project.name,
            type: "PROJECT",
            weight: 100,
            sortOrder: 0,
          },
        });
      }

      // Group items by work section
      const sectionNodes = new Map<string, string>();
      let sectionIndex = 1;
      let activityIndex = 1;

      for (const item of normalizedItems) {
        let sectionId = sectionNodes.get(item.section);
        if (!sectionId) {
          const secCode = `SEC-${String(sectionIndex).padStart(2, "0")}`;
          const existingSec = await tx.wBSNode.findUnique({
            where: { projectId_code: { projectId, code: secCode } },
          });
          const secNode =
            existingSec ??
            (await tx.wBSNode.create({
              data: {
                projectId,
                parentId: rootNode.id,
                code: secCode,
                name: item.section,
                type: "SECTION",
                weight: 0,
                sortOrder: sectionIndex,
              },
            }));
          sectionId = secNode.id;
          sectionNodes.set(item.section, sectionId);
          sectionIndex++;
        }

        const actCode = `ACT-${boqVersion.version}-${String(activityIndex).padStart(3, "0")}`;
        const weight =
          totalBoqAmount > 0
            ? Math.round((item.amount / totalBoqAmount) * 10000) / 100
            : 0;

        const actNode = await tx.wBSNode.upsert({
          where: { projectId_code: { projectId, code: actCode } },
          update: {
            name: item.description.slice(0, 120),
            weight,
            parentId: sectionId,
          },
          create: {
            projectId,
            parentId: sectionId,
            code: actCode,
            name: item.description.slice(0, 120),
            type: "ACTIVITY",
            weight,
            sortOrder: activityIndex,
          },
        });

        // Create Activity record if not exists
        const existingActivity = await tx.activity.findFirst({
          where: { wbsNodeId: actNode.id },
        });
        if (!existingActivity) {
          await tx.activity.create({
            data: {
              wbsNodeId: actNode.id,
              status: "NOT_STARTED",
            },
          });
        }

        await tx.bOQItem.create({
          data: {
            boqVersionId: boqId,
            itemNo: item.itemNo,
            description: item.description,
            unit: item.unit,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount,
            remarks: item.remarks,
            wbsNodeId: actNode.id,
          },
        });

        activityIndex++;
      }

      const updatedVersion = await tx.bOQVersion.update({
        where: { id: boqId },
        data: {
          status: "COMMITTED",
          mappingJson: {
            ...storedJson,
            confirmedMapping: mapping ?? storedJson.detectedMapping,
            reconciledTotal: totalBoqAmount,
          } as Prisma.InputJsonValue,
        },
        include: {
          _count: { select: { items: true } },
        },
      });

      return updatedVersion;
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "COMMIT_BOQ",
      entity: "BOQVersion",
      entityId: boqId,
      after: {
        itemsCount: normalizedItems.length,
        reconciledTotal: totalBoqAmount,
      },
    });

    return NextResponse.json({
      data: {
        boqVersion: committed,
        itemsCount: normalizedItems.length,
        reconciledTotal: totalBoqAmount,
        warningsCount: normalizedItems.filter((i) => i.warnings.length > 0).length,
      },
    });
  } catch (error) {
    console.error("Error committing BOQ:", error);
    return NextResponse.json({ error: "Failed to commit BOQ" }, { status: 500 });
  }
}
