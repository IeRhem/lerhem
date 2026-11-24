"use server";

import { redirect } from "next/navigation";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { clearAuthCookies, setAuthCookies } from "@/lib/session";

export interface AuthFormState {
  error?: string;
}

export async function loginWithPasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Please enter both your email address and password." };
  }

  let destination = "/overview";
  try {
    const tokens = await createApiClient().login({ email, password });
    await setAuthCookies(tokens);
    destination = tokens.user.role === "ADMIN" ? "/overview" : "/portal";
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Unable to sign in right now. Make sure the API server is running.",
    };
  }

  redirect(destination);
}

export async function verifyMagicInviteAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const token = String(formData.get("token") ?? "").trim();
  const passwordRaw = String(formData.get("password") ?? "").trim();

  if (!token) {
    return { error: "Please provide your invitation token." };
  }
  if (passwordRaw && passwordRaw.length < 8) {
    return { error: "Optional password must be at least 8 characters." };
  }

  let destination = "/portal";
  try {
    const tokens = await createApiClient().verifyMagicLink({
      token,
      password: passwordRaw || null,
    });
    await setAuthCookies(tokens);
    destination = tokens.user.role === "ADMIN" ? "/overview" : "/portal";
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Invitation verification failed.",
    };
  }

  redirect(destination);
}

export async function logoutAction() {
  await clearAuthCookies();
  redirect("/login");
}
