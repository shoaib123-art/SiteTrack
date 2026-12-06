import { NextRequest, NextResponse } from "next/server";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";
import { MAX_FILE_SIZE } from "@/lib/constants";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
]);

// POST /api/upload - Upload compressed DPR photo to Supabase Storage (tenant-isolated)
export async function POST(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const siteId = String(formData.get("siteId") || "general");

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File exceeds maximum size limit (25 MB)" },
        { status: 400 }
      );
    }
    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, WEBP, or HEIC images are supported" },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "sitetrack-photos";

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectPath = `${user.tenantId}/${siteId}/${Date.now()}-${safeName}`;

    if (supabaseUrl && serviceKey) {
      const arrayBuf = await file.arrayBuffer();
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            "Content-Type": file.type || "image/jpeg",
            "x-upsert": "true",
          },
          body: arrayBuf,
        }
      );

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        return NextResponse.json(
          { error: `Supabase Storage upload failed: ${errText}` },
          { status: 502 }
        );
      }

      const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
      const proxyUrl = `/api/upload/file?path=${encodeURIComponent(objectPath)}`;
      return NextResponse.json(
        {
          data: {
            url: proxyUrl,
            publicUrl,
            path: objectPath,
            storage: "supabase",
            size: file.size,
          },
        },
        { status: 201 }
      );
    }

    // Fallback metadata when Supabase Storage keys are not yet configured
    return NextResponse.json(
      {
        data: {
          url: `/local-pending/${objectPath}`,
          path: objectPath,
          storage: "local-metadata",
          size: file.size,
          tenantId: user.tenantId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload file" }, { status: 500 });
  }
}
