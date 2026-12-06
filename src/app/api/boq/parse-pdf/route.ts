import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { MAX_FILE_SIZE } from "@/lib/constants";
import { parseBoqTextToRows } from "@/lib/boq-pdf-parser";

// POST /api/boq/parse-pdf - Extract structured BOQ rows from uploaded PDF (tenant-authenticated)
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    if (!user.tenantId) {
      return NextResponse.json({ error: "Tenant context required" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No PDF file uploaded" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "PDF file exceeds maximum size limit (25 MB)" },
        { status: 400 }
      );
    }

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return NextResponse.json(
        { error: "Please upload a valid .pdf file" },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const { text } = await extractText(bytes, { mergePages: false });
    const pages = Array.isArray(text) ? text : [String(text || "")];

    const parsed = parseBoqTextToRows(pages);

    if (parsed.isScannedOrEmpty) {
      return NextResponse.json(
        {
          error:
            "This PDF appears to be a scanned image without selectable text. Upload an Excel/CSV or text-based PDF, or add BOQ items manually below.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      data: {
        tenantId: user.tenantId,
        fileName: file.name,
        headers: parsed.columns,
        rows: parsed.rows,
        extractedChars: parsed.extractedChars,
      },
    });
  } catch (error) {
    console.error("PDF BOQ parse error:", error);
    return NextResponse.json(
      { error: "Failed to read PDF file. Please verify it is a valid non-encrypted PDF." },
      { status: 500 }
    );
  }
}
