import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createApiClient,
  type TokenPairOut,
  type UserOut,
} from "@lerhem/api-client";

export const ACCESS_COOKIE = "lerhem_access";
export const REFRESH_COOKIE = "lerhem_refresh";
export const ACCESS_MAX_AGE = 60 * 60 * 2;
export const REFRESH_PERSISTENT_MAX_AGE = 60 * 60 * 24 * 14;

const isProd = process.env.NODE_ENV === "production";

export async function setAuthCookies(tokens: TokenPairOut) {
  const store = await cookies();
  store.set(ACCESS_COOKIE, tokens.access, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_MAX_AGE,
  });
  store.set(REFRESH_COOKIE, tokens.refresh, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    ...(tokens.remember_me !== false
      ? { maxAge: REFRESH_PERSISTENT_MAX_AGE }
      : {}),
  });
}

export async function clearAuthCookies() {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export interface ActiveSession {
  user: UserOut;
  accessToken: string;
}

export async function getActiveSession(): Promise<ActiveSession | null> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_COOKIE)?.value;
  if (!accessToken) {
    return null;
  }

  try {
    const user = await createApiClient({ accessToken }).getMe();
    return { user, accessToken };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<ActiveSession> {
  const session = await getActiveSession();
  if (!session) {
    redirect("/login?expired=1");
  }
  return session;
}

export async function requireAdminSession(): Promise<ActiveSession> {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    redirect("/portal");
  }
  return session;
}
