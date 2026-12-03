"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, createApiClient } from "@lerhem/api-client";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  requireSession,
  setAuthCookies,
} from "@/lib/session";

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
  const remember_me = formData.get("remember_me") === "on";

  if (!email || !password) {
    return { error: "Please enter both your email address and password." };
  }

  let destination = "/overview";
  try {
    const tokens = await createApiClient().login({
      email,
      password,
      remember_me,
    });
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
  const store = await cookies();
  const accessToken = store.get(ACCESS_COOKIE)?.value;
  const refreshToken = store.get(REFRESH_COOKIE)?.value;

  try {
    await createApiClient({ accessToken }).logout(refreshToken);
  } catch {
    // Proceed with local cookie cleanup even if session was already expired
  }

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
    revalidatePath("/portal");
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
    revalidatePath("/account");
    revalidatePath("/portal");
    return {
      success: "Password updated. Other active sessions have been signed out.",
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError ? error.detail : "Failed to change password.",
    };
  }
}

export async function revokeSessionAction(formData: FormData): Promise<void> {
  const { accessToken } = await requireSession();
  const sessionId = String(formData.get("session_id") ?? "").trim();
  if (!sessionId) return;

  const result = await createApiClient({ accessToken }).revokeSession(
    sessionId,
  );
  if (result.revoked_current) {
    await clearAuthCookies();
    redirect("/login");
  }
  revalidatePath("/account");
  revalidatePath("/portal");
}

export async function revokeOtherSessionsAction(
  _prev: AuthFormState,
  _formData: FormData,
): Promise<AuthFormState> {
  void _prev;
  void _formData;
  const { accessToken } = await requireSession();

  try {
    const result = await createApiClient({
      accessToken,
    }).revokeOtherSessions();
    revalidatePath("/account");
    revalidatePath("/portal");
    return {
      success:
        result.revoked_count === 0
          ? "No other active sessions found."
          : `Signed out ${result.revoked_count} other ${result.revoked_count === 1 ? "session" : "sessions"}.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Failed to revoke other sessions.",
    };
  }
}

export async function requestPasswordResetAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void _prev;
  const email = String(formData.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }
  try {
    const res = await createApiClient().requestPasswordReset(email);
    return {
      success:
        res.detail ||
        "If an account exists for that email, a password reset link has been sent.",
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Unable to request a password reset right now.",
    };
  }
}

export async function confirmPasswordResetAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  void _prev;
  const token = String(formData.get("token") ?? "").trim();
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!token) {
    return { error: "Missing password reset token." };
  }
  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (newPassword !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  try {
    const res = await createApiClient().confirmPasswordReset({
      token,
      new_password: newPassword,
    });
    return {
      success: res.detail || "Password updated. You can now sign in.",
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Could not reset password. The link may have expired.",
    };
  }
}
