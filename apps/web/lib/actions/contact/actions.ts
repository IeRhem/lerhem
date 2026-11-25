"use server";

import { ApiError, createApiClient } from "@lerhem/api-client";

export interface ContactActionState {
  status: "idle" | "success" | "error";
  message: string;
  fieldErrors?: Partial<Record<"name" | "email" | "project_summary", string>>;
}

export async function submitContactInquiry(
  _prevState: ContactActionState,
  formData: FormData,
): Promise<ContactActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const budget_range = String(formData.get("budget_range") ?? "").trim();
  const timeline = String(formData.get("timeline") ?? "").trim();
  const project_summary = String(formData.get("project_summary") ?? "").trim();
  const website_honeypot = String(formData.get("website_honeypot") ?? "").trim();

  const fieldErrors: ContactActionState["fieldErrors"] = {};
  if (name.length < 2) {
    fieldErrors.name = "Please enter your full name (at least 2 characters).";
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "Please enter a valid email address so I can reply.";
  }
  if (project_summary.length < 15) {
    fieldErrors.project_summary =
      "Share at least a brief overview (15+ characters) of what you want to build.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Please check the highlighted fields below.",
      fieldErrors,
    };
  }

  try {
    const result = await createApiClient().submitInquiry({
      name,
      email,
      phone,
      company,
      budget_range,
      timeline,
      project_summary,
      website_honeypot,
    });
    return {
      status: "success",
      message: result.message,
    };
  } catch (error) {
    const detail =
      error instanceof ApiError
        ? error.detail
        : "Unable to send your message right now. Please try again in a moment.";
    return {
      status: "error",
      message: detail,
    };
  }
}
