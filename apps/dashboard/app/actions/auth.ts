"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { clearAuthCookies, requireSession, setAuthCookies } from "@/lib/session";

export interface AuthFormState {
  error?: string;
  success?: string;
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

export async function updateAccountProfileAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { accessToken } = await requireSession();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const avatar_url = String(formData.get("avatar_url") ?? "").trim();

  if (!full_name || !email) {
    return { error: "Full name and email are required." };
  }

  try {
    await createApiClient({ accessToken }).updateMe({
      full_name,
      email,
      avatar_url,
    });
    revalidatePath("/account");
    revalidatePath("/overview");
    return { success: "Account profile updated." };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Failed to update account profile.",
    };
  }
}

export async function changePasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { accessToken } = await requireSession();
  const current_password = String(formData.get("current_password") ?? "");
  const new_password = String(formData.get("new_password") ?? "");

  if (new_password.length < 8) {
    return { error: "New password must be at least 8 characters." };
  }

  try {
    await createApiClient({ accessToken }).changePassword({
      current_password,
      new_password,
    });
    return { success: "Password updated." };
  } catch (error) {
    return {
      error:
        error instanceof ApiError ? error.detail : "Failed to change password.",
    };
  }
}
