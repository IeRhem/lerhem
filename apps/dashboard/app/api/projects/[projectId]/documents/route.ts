import { NextResponse } from "next/server";
import { getDefaultApiBaseUrl } from "@lerhem/api-client";
import { getActiveSession } from "@/lib/session";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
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

  const { projectId } = await context.params;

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
      { detail: "Please choose a document file to upload." },
      { status: 400 },
    );
  }

  const outbound = new FormData();
  outbound.append("file", file, file.name);
  outbound.append("title", String(incoming.get("title") ?? "").trim());
  outbound.append(
    "is_client_visible",
    String(incoming.get("is_client_visible") ?? "true"),
  );

  try {
    const upstream = await fetch(
      `${getDefaultApiBaseUrl()}/api/v1/admin/projects/${encodeURIComponent(projectId)}/documents`,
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
      .catch(() => ({ detail: "Unexpected response from document API." }));
    return NextResponse.json(payload, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { detail: "Failed to upload document." },
      { status: 502 },
    );
  }
}
