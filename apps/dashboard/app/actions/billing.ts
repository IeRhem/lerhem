"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface BillingActionResult {
  ok: boolean;
  message?: string;
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.detail || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export async function createProposalAction(
  _prev: BillingActionResult,
  formData: FormData,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  const title = String(formData.get("title") ?? "").trim();
  const clientName = String(formData.get("client_name") ?? "").trim();
  const clientEmail = String(formData.get("client_email") ?? "").trim();
  const organizationId = String(formData.get("organization_id") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD").trim();
  const validUntil = String(formData.get("valid_until") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const scopeMarkdown = String(formData.get("scope_markdown") ?? "").trim();
  const itemsRaw = String(formData.get("items_json") ?? "[]");

  const items: Array<{
    title: string;
    description: string;
    amount: number;
    due_date: string | null;
  }> = [];
  try {
    const parsed = JSON.parse(itemsRaw) as unknown;
    if (!Array.isArray(parsed)) {
      return { ok: false, message: "Line items must be a list." };
    }
    for (let idx = 0; idx < parsed.length; idx++) {
      const raw = parsed[idx];
      if (typeof raw !== "object" || raw === null) {
        return { ok: false, message: `Line item #${idx + 1} is malformed.` };
      }
      const record = raw as Record<string, unknown>;
      const itemTitle = String(record.title ?? "").trim();
      const itemAmount = Number(record.amount);
      if (itemTitle.length < 2) {
        return {
          ok: false,
          message: `Line item #${idx + 1} must have a title of at least 2 characters.`,
        };
      }
      if (!Number.isFinite(itemAmount) || itemAmount < 0) {
        return {
          ok: false,
          message: `Line item #${idx + 1} must have a valid non-negative amount.`,
        };
      }
      items.push({
        title: itemTitle,
        description: String(record.description ?? "").trim(),
        amount: itemAmount,
        due_date: record.due_date ? String(record.due_date) : null,
      });
    }
  } catch {
    return { ok: false, message: "Invalid line items payload." };
  }

  if (title.length < 2 || clientName.length < 2 || !clientEmail) {
    return {
      ok: false,
      message: "Title, client name, and client email are required.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminCreateProposal({
      title,
      client_name: clientName,
      client_email: clientEmail,
      organization_id: organizationId || null,
      currency,
      valid_until: validUntil || null,
      summary,
      scope_markdown: scopeMarkdown,
      items,
    });
    revalidatePath("/billing");
    return { ok: true, message: `Proposal "${title}" created as draft.` };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to create proposal."),
    };
  }
}

export async function sendProposalAction(
  proposalId: string,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateProposal(proposalId, {
      status: "SENT",
    });
    revalidatePath("/billing");
    revalidatePath("/inquiries");
    return { ok: true, message: "Proposal sent to client via email." };
  } catch (err) {
    return { ok: false, message: extractError(err, "Failed to send proposal.") };
  }
}

export async function convertProposalToProjectAction(
  proposalId: string,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    const res = await createApiClient({
      accessToken,
    }).adminConvertProposalToProject(proposalId);
    revalidatePath("/billing");
    revalidatePath("/projects");
    revalidatePath("/overview");
    return {
      ok: true,
      message: `Created project "${res.project_name}" with ${res.milestones_created} milestone(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to convert proposal."),
    };
  }
}

export async function deleteProposalAction(
  proposalId: string,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminDeleteProposal(proposalId);
    revalidatePath("/billing");
    return { ok: true, message: "Proposal deleted." };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to delete proposal."),
    };
  }
}

export async function respondToProposalAction(
  _prev: BillingActionResult,
  formData: FormData,
): Promise<BillingActionResult> {
  const publicToken = String(formData.get("public_token") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim().toUpperCase();
  const signerName = String(formData.get("signer_name") ?? "").trim();
  const feedback = String(formData.get("feedback") ?? "").trim();

  if (!publicToken) {
    return { ok: false, message: "Missing proposal token." };
  }
  try {
    const reqHeaders = await headers();
    const trustedIp =
      reqHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      reqHeaders.get("cf-connecting-ip")?.trim() ||
      reqHeaders.get("x-real-ip")?.trim() ||
      "";
    await createApiClient({
      fetchInit: trustedIp
        ? { headers: { "X-Forwarded-For": trustedIp } }
        : undefined,
    }).publicRespondProposal(publicToken, {
      decision,
      signer_name: signerName,
      feedback,
    });
    revalidatePath(`/proposals/${publicToken}`);
    revalidatePath("/billing");
    return {
      ok: true,
      message:
        decision === "ACCEPTED"
          ? "Proposal accepted! Rhema has been notified and will kick off your project."
          : "Response recorded. Thank you for the feedback.",
    };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Could not submit your response."),
    };
  }
}

export async function createStandaloneInvoiceAction(
  _prev: BillingActionResult,
  formData: FormData,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  const organizationId = String(formData.get("organization_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  const currency = String(formData.get("currency") ?? "USD").trim();
  const status = String(formData.get("status") ?? "DRAFT").trim();
  const dueDate = String(formData.get("due_date") ?? "").trim();
  const paymentUrl = String(formData.get("payment_url") ?? "").trim();

  if (!organizationId || title.length < 2 || !Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      message: "Client organization, title, and a positive amount are required.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminCreateStandaloneInvoice({
      organization_id: organizationId,
      title,
      description,
      amount,
      currency,
      status,
      due_date: dueDate || null,
      payment_url: paymentUrl,
    });
    revalidatePath("/billing");
    revalidatePath("/analytics");
    return { ok: true, message: `Invoice "${title}" created.` };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to create invoice."),
    };
  }
}

export async function updateStandaloneInvoiceStatusAction(
  invoiceId: string,
  status: string,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateStandaloneInvoice(
      invoiceId,
      { status },
    );
    revalidatePath("/billing");
    revalidatePath("/analytics");
    return { ok: true, message: `Invoice marked ${status.toLowerCase()}.` };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to update invoice."),
    };
  }
}

export async function deleteStandaloneInvoiceAction(
  invoiceId: string,
): Promise<BillingActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminDeleteStandaloneInvoice(
      invoiceId,
    );
    revalidatePath("/billing");
    return { ok: true, message: "Invoice deleted." };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to delete invoice."),
    };
  }
}
