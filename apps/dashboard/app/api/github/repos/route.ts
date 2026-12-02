import { NextResponse } from "next/server";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { getActiveSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ detail: "Authentication required." }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ detail: "Admin privileges required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const includeForks = searchParams.get("include_forks") === "true";

  try {
    const data = await createApiClient({
      accessToken: session.accessToken,
    }).adminListGithubRepos(includeForks);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { detail: error.detail },
        { status: error.status || 502 },
      );
    }
    return NextResponse.json(
      { detail: "Failed to fetch repositories from GitHub." },
      { status: 502 },
    );
  }
}
