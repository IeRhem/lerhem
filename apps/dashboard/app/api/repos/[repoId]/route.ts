import { NextResponse } from "next/server";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { getActiveSession } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ repoId: string }> },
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

  const { repoId } = await context.params;
  try {
    const data = await createApiClient({
      accessToken: session.accessToken,
    }).adminGetTrackedRepo(repoId);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { detail: error.detail },
        { status: error.status || 502 },
      );
    }
    return NextResponse.json(
      { detail: "Failed to load repository details." },
      { status: 502 },
    );
  }
}
