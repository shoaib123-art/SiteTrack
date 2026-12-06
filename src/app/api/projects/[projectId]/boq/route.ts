import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { extractText } from "unpdf";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { logAudit } from "@/lib/audit";
import { MAX_FILE_SIZE } from "@/lib/constants";
import { parseBoqTextToRows } from "@/lib/boq-pdf-parser";

type RouteParams = { params: Promise<{ projectId: string }> };

export interface ParsedBOQRow {
  rowIndex: number;
  itemNo: string;
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  amount: number;
  remarks: string;
  isSectionHeader: boolean;
  warnings: string[];
}

function detectColumns(headers: string[]) {
  const norm = headers.map((h) => String(h || "").trim().toLowerCase());
  const findCol = (patterns: string[]) => {
    const idx = norm.findIndex((h) => patterns.some((p) => h.includes(p)));
    return idx >= 0 ? headers[idx] : "";
  };
  return {
    itemNo: findCol(["item", "sr", "no.", "code", "ref"]),
    description: findCol(["desc", "particular", "work", "specification", "name"]),
    unit: findCol(["unit", "uom"]),
    quantity: findCol(["qty", "quantity", "quant"]),
    rate: findCol(["rate", "unit price", "price"]),
    amount: findCol(["amount", "total", "cost"]),
    remarks: findCol(["remark", "note", "comment"]),
  };
}

// GET /api/projects/[projectId]/boq - List BOQ versions
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const versions = await prisma.bOQVersion.findMany({
      where: { projectId },
      include: {
        uploader: { select: { id: true, name: true, email: true } },
        _count: { select: { items: true } },
      },
      orderBy: { version: "desc" },
    });

    return NextResponse.json({ data: versions });
  } catch (error) {
    console.error("Error listing BOQ versions:", error);
    return NextResponse.json({ error: "Failed to list BOQ versions" }, { status: 500 });
  }
}

// POST /api/projects/[projectId]/boq - Upload and parse BOQ Excel/CSV file
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;
    const { projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    let fileName = "boq-upload.xlsx";
    let rawRows: Record<string, unknown>[] = [];
    let headers: string[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "File exceeds maximum allowed size of 25 MB" },
          { status: 400 }
        );
      }

      fileName = file.name;
      const ext = fileName.split(".").pop()?.toLowerCase();
      if (!["xlsx", "xls", "csv", "pdf"].includes(ext || "")) {
        return NextResponse.json(
          { error: "Unsupported file format. Please upload .pdf, .xlsx, .xls, or .csv" },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (ext === "pdf") {
        const { text } = await extractText(new Uint8Array(buffer), { mergePages: false });
        const pages = Array.isArray(text) ? text : [String(text || "")];
        const parsedPdf = parseBoqTextToRows(pages);
        if (parsedPdf.isScannedOrEmpty) {
          return NextResponse.json(
            {
              error:
                "This PDF appears to be a scanned image without selectable text. Upload an Excel/CSV or text-based PDF.",
            },
            { status: 422 }
          );
        }
        headers = parsedPdf.columns;
        rawRows = parsedPdf.rows as unknown as Record<string, unknown>[];
      } else {
        const workbook = XLSX.read(buffer, { type: "buffer" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: "",
        });

        // Auto-detect header row (first row with >= 3 non-empty cells containing typical BOQ keywords or text)
        let headerRowIdx = 0;
        for (let i = 0; i < Math.min(20, matrix.length); i++) {
          const row = matrix[i] || [];
          const nonEmpty = row.filter((c) => String(c || "").trim() !== "");
          const joined = nonEmpty.map((c) => String(c).toLowerCase()).join(" ");
          if (
            nonEmpty.length >= 3 &&
            (joined.includes("description") ||
              joined.includes("qty") ||
              joined.includes("quantity") ||
              joined.includes("rate") ||
              joined.includes("unit") ||
              joined.includes("item"))
          ) {
            headerRowIdx = i;
            break;
          }
        }

        headers = (matrix[headerRowIdx] || []).map((c, idx) =>
          String(c || "").trim() || `Column_${idx + 1}`
        );
        rawRows = matrix.slice(headerRowIdx + 1).map((row) => {
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            obj[h] = row[idx] ?? "";
          });
          return obj;
        });
      }
    } else {
      // Allow JSON payload for programmatic/sample uploads
      const body = await req.json();
      fileName = body.fileName || "boq-data.json";
      rawRows = Array.isArray(body.rows) ? body.rows : [];
      headers = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];
    }

    // Filter completely blank rows
    rawRows = rawRows.filter((row) =>
      Object.values(row).some((v) => String(v ?? "").trim() !== "")
    );

    const detectedMapping = detectColumns(headers);

    // Determine next version number
    const latest = await prisma.bOQVersion.findFirst({
      where: { projectId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const nextVersion = (latest?.version ?? 0) + 1;

    const boqVersion = await prisma.bOQVersion.create({
      data: {
        projectId,
        fileName,
        fileUrl: `/uploads/boq/${projectId}/v${nextVersion}-${fileName}`,
        version: nextVersion,
        status: "MAPPING",
        uploadedBy: user.id,
        mappingJson: {
          headers,
          detectedMapping,
          rawRows: rawRows.slice(0, 5000),
          totalRows: rawRows.length,
        } as Prisma.InputJsonValue,
      },
    });

    await logAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: "UPLOAD_BOQ",
      entity: "BOQVersion",
      entityId: boqVersion.id,
      after: { fileName, version: nextVersion, totalRows: rawRows.length },
    });

    return NextResponse.json(
      {
        data: {
          boqVersion: {
            id: boqVersion.id,
            version: boqVersion.version,
            fileName: boqVersion.fileName,
            status: boqVersion.status,
          },
          headers,
          detectedMapping,
          previewRows: rawRows.slice(0, 100),
          totalRows: rawRows.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error uploading BOQ:", error);
    return NextResponse.json({ error: "Failed to parse BOQ file" }, { status: 500 });
  }
}
