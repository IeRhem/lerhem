import { NextResponse } from "next/server";
import { getDefaultApiBaseUrl } from "@lerhem/api-client";
import { getActiveSession } from "@/lib/session";

export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { detail: "Admin privileges required." },
      { status: 403 },
    );
  }

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return NextResponse.json(
      { detail: "Invalid multipart upload request." },
      { status: 400 },
    );
  }

  const file = incoming.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { detail: "Please select an image file to upload." },
      { status: 400 },
    );
  }

  const outbound = new FormData();
  outbound.append("file", file, file.name);

  try {
    const upstream = await fetch(
      `${getDefaultApiBaseUrl()}/api/v1/admin/media/upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: outbound,
        cache: "no-store",
      },
    );

    const payload = await upstream
      .json()
      .catch(() => ({ detail: "Unexpected response from media upload API." }));
    return NextResponse.json(payload, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { detail: "Failed to upload image to media service." },
      { status: 502 },
    );
  }
}
