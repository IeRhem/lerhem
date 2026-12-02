import { NextResponse } from "next/server";
import { getDefaultApiBaseUrl } from "@lerhem/api-client";
import { getActiveSession } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ documentId: string }> },
) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }

  const { documentId } = await context.params;
  try {
    const upstream = await fetch(
      `${getDefaultApiBaseUrl()}/api/v1/portal/documents/${encodeURIComponent(documentId)}/download`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
        cache: "no-store",
      },
    );

    if (!upstream.ok) {
      const payload = await upstream
        .json()
        .catch(() => ({ detail: "Document unavailable." }));
      return NextResponse.json(payload, { status: upstream.status });
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      upstream.headers.get("content-type") || "application/octet-stream",
    );
    const disposition = upstream.headers.get("content-disposition");
    if (disposition) {
      headers.set("Content-Disposition", disposition);
    }
    headers.set("X-Content-Type-Options", "nosniff");

    const bytes = await upstream.arrayBuffer();
    return new Response(bytes, { status: 200, headers });
  } catch {
    return NextResponse.json(
      { detail: "Failed to fetch document from storage." },
      { status: 502 },
    );
  }
}
