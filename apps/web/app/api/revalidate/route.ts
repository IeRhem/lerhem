import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

const STATIC_ALLOWED_TAGS = new Set([
  "case-studies",
  "journal",
  "site-settings",
  "testimonials",
]);
const SLUG_TAG_PATTERN = /^(case-study|journal):[a-z0-9-]+$/i;

function secretsMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function isAllowedTag(tag: string): boolean {
  return STATIC_ALLOWED_TAGS.has(tag) || SLUG_TAG_PATTERN.test(tag);
}

export async function POST(request: NextRequest) {
  const secret = (request.headers.get("x-revalidate-secret") ?? "").trim();
  const expectedSecret = (process.env.REVALIDATE_SECRET ?? "").trim();
  if (!secretsMatch(secret, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    tags?: unknown;
  } | null;

  const tags = Array.isArray(body?.tags)
    ? body.tags.filter(
        (tag): tag is string => typeof tag === "string" && isAllowedTag(tag),
      )
    : [];

  for (const tag of tags) {
    revalidateTag(tag, "max");
  }

  return NextResponse.json({ revalidated: true, tags });
}
