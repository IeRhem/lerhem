import { NextResponse, type NextRequest } from "next/server";
import { getDefaultApiBaseUrl, type TokenPairOut } from "@lerhem/api-client";

const ACCESS_COOKIE = "lerhem_access";
const REFRESH_COOKIE = "lerhem_refresh";
const ACCESS_MAX_AGE = 60 * 60 * 2;
const REFRESH_PERSISTENT_MAX_AGE = 60 * 60 * 24 * 14;

function isJwtExpiringSoon(token: string, bufferSeconds = 60): boolean {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number") return true;
    return payload.exp <= Math.floor(Date.now() / 1000) + bufferSeconds;
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname.startsWith("/proposals/")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/login")) {
    if (
      searchParams.get("expired") === "1" &&
      (request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE))
    ) {
      const response = NextResponse.next();
      response.cookies.delete(ACCESS_COOKIE);
      response.cookies.delete(REFRESH_COOKIE);
      return response;
    }
    return NextResponse.next();
  }

  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if ((!accessToken || isJwtExpiringSoon(accessToken)) && refreshToken) {
    try {
      const apiBase = getDefaultApiBaseUrl();
      const xff = request.headers.get("x-forwarded-for");
      const ua = request.headers.get("user-agent") ?? "";
      const refreshRes = await fetch(`${apiBase}/api/v1/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(ua ? { "User-Agent": ua } : {}),
          ...(xff ? { "X-Forwarded-For": xff } : {}),
        },
        body: JSON.stringify({ refresh: refreshToken }),
      });

      if (refreshRes.ok) {
        const tokens = (await refreshRes.json()) as TokenPairOut;
        request.cookies.set(ACCESS_COOKIE, tokens.access);
        request.cookies.set(REFRESH_COOKIE, tokens.refresh);

        const response = NextResponse.next({ request });
        const isProd = process.env.NODE_ENV === "production";
        response.cookies.set(ACCESS_COOKIE, tokens.access, {
          httpOnly: true,
          secure: isProd,
          sameSite: "lax",
          path: "/",
          maxAge: ACCESS_MAX_AGE,
        });
        response.cookies.set(REFRESH_COOKIE, tokens.refresh, {
          httpOnly: true,
          secure: isProd,
          sameSite: "lax",
          path: "/",
          ...(tokens.remember_me !== false
            ? { maxAge: REFRESH_PERSISTENT_MAX_AGE }
            : {}),
        });
        return response;
      }
    } catch {
      if (accessToken && !isJwtExpiringSoon(accessToken, 0)) {
        return NextResponse.next();
      }
    }

    const expiredRedirect = NextResponse.redirect(
      new URL("/login?expired=1", request.url),
    );
    expiredRedirect.cookies.delete(ACCESS_COOKIE);
    expiredRedirect.cookies.delete(REFRESH_COOKIE);
    return expiredRedirect;
  }

  if (!accessToken) {
    const expiredRedirect = NextResponse.redirect(
      new URL("/login?expired=1", request.url),
    );
    expiredRedirect.cookies.delete(ACCESS_COOKIE);
    expiredRedirect.cookies.delete(REFRESH_COOKIE);
    return expiredRedirect;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon\\.png|icon-192\\.png|icon-512\\.png|logo\\.svg|manifest\\.webmanifest).*)",
  ],
};
