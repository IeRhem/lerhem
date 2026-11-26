"use server";

import {
  ApiError,
  createApiClient,
  getDefaultApiBaseUrl,
} from "@lerhem/api-client";

export interface ContactFormValues {
  name: string;
  email: string;
  phone: string;
  company: string;
  budget_range: string;
  timeline: string;
  project_summary: string;
}

export interface ContactActionState {
  status: "idle" | "success" | "error";
  message: string;
  details?: string[];
  fieldErrors?: Partial<Record<"name" | "email" | "project_summary", string>>;
  values?: ContactFormValues;
}

function formatUnexpectedError(error: unknown): string[] {
  if (error instanceof ApiError) {
    return error.detail
      .split(" | ")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (error instanceof Error) {
    const cause = error.cause as { code?: string; message?: string } | undefined;
    const causeCode = cause?.code ? ` (${cause.code})` : "";
    const causeMsg =
      cause?.message && cause.message !== error.message
        ? ` — ${cause.message}`
        : "";
    if (process.env.NODE_ENV === "development") {
      return [
        `Could not reach API at ${getDefaultApiBaseUrl()}: ${error.message}${causeCode}${causeMsg}. Make sure @lerhem/api is running on port 8000.`,
      ];
    }
    return [`Service connection error${causeCode || `: ${error.message}`}.`];
  }

  return ["An unexpected error occurred while submitting your inquiry."];
}

export async function submitContactInquiry(
  _prevState: ContactActionState,
  formData: FormData,
): Promise<ContactActionState> {
  const values: ContactFormValues = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    company: String(formData.get("company") ?? "").trim(),
    budget_range: String(formData.get("budget_range") ?? "").trim(),
    timeline: String(formData.get("timeline") ?? "").trim(),
    project_summary: String(formData.get("project_summary") ?? "").trim(),
  };
  const website_honeypot = String(formData.get("website_honeypot") ?? "").trim();

  const fieldErrors: ContactActionState["fieldErrors"] = {};
  const details: string[] = [];

  if (values.name.length < 2) {
    fieldErrors.name = "Please enter your name (at least 2 characters).";
    details.push(`Name: ${fieldErrors.name}`);
  }
  if (!values.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    fieldErrors.email = "Please enter a valid email address so I can reply.";
    details.push(`Email: ${fieldErrors.email}`);
  }
  if (values.project_summary.length < 15) {
    fieldErrors.project_summary =
      "Share at least a brief overview (15+ characters) of what you want to build.";
    details.push(`Project details: ${fieldErrors.project_summary}`);
  }

  if (details.length > 0) {
    return {
      status: "error",
      message: "Please fix the highlighted fields before sending:",
      details,
      fieldErrors,
      values,
    };
  }

  try {
    const result = await createApiClient().submitInquiry({
      ...values,
      website_honeypot,
    });
    return {
      status: "success",
      message: result.message,
    };
  } catch (error) {
    const errorDetails = formatUnexpectedError(error);
    const heading =
      error instanceof ApiError
        ? `Could not submit inquiry (HTTP ${error.status}):`
        : "Unable to send your message right now:";

    return {
      status: "error",
      message: heading,
      details: errorDetails,
      values,
    };
  }
}
