import { NextRequest, NextResponse } from "next/server";
import { getApiUser, SessionUser } from "@/lib/auth-helpers";

// GET /api/upload/file?path=... - Authenticated tenant-isolated photo stream from Supabase Storage
export async function GET(req: NextRequest) {
  try {
    const userOrRes = await getApiUser(req);
    if (userOrRes instanceof NextResponse) return userOrRes;
    const user = userOrRes as SessionUser;

    const { searchParams } = new URL(req.url);
    const objectPath = searchParams.get("path") || "";

    // Enforce strict tenant isolation so users can only view photos belonging to their tenantId
    if (!objectPath || !objectPath.startsWith(`${user.tenantId}/`)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "sitetrack-photos";

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Supabase Storage not configured" },
        { status: 503 }
      );
    }

    const encodedPath = objectPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");

    const res = await fetch(
      `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`,
      {
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Photo not found in storage" },
        { status: res.status }
      );
    }

    const bytes = await res.arrayBuffer();
    const contentType = res.headers.get("content-type") || "image/jpeg";
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Photo stream error:", error);
    return NextResponse.json({ error: "Failed to load photo" }, { status: 500 });
  }
}
