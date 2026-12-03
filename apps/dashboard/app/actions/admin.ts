"use server";

import { revalidatePath } from "next/cache";
import { ApiError, createApiClient, type InviteListOut } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface ActionResult {
  ok: boolean;
  message?: string;
  inviteUrl?: string;
  paymentUrl?: string;
}

export async function updateSiteSettingsAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const contact_email = String(formData.get("contact_email") ?? "").trim();
  const whatsapp_number = String(formData.get("whatsapp_number") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const prefer_whatsapp_on_contact =
    formData.get("prefer_whatsapp_on_contact") === "on";
  const availability_status = String(
    formData.get("availability_status") ?? "AVAILABLE",
  ).trim();
  const availability_note = String(
    formData.get("availability_note") ?? "",
  ).trim();

  try {
    await createApiClient({ accessToken }).adminUpdateSiteSettings({
      contact_email,
      whatsapp_number,
      location,
      prefer_whatsapp_on_contact,
      availability_status,
      availability_note,
    });
    revalidatePath("/content");
    return {
      ok: true,
      message:
        "Saved public settings and revalidated lerhem.dev.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to save contact settings.",
    };
  }
}

export async function updateInquiryStatusAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("inquiry_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !status) return;
  await createApiClient({ accessToken }).updateInquiryStatus(id, status);
  revalidatePath("/inquiries");
  revalidatePath("/overview");
}

export interface ConvertInquiryActionResult extends ActionResult {
  projectName?: string;
}

export async function convertInquiryAction(
  _prev: ConvertInquiryActionResult,
  formData: FormData,
): Promise<ConvertInquiryActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const inquiryId = String(formData.get("inquiry_id") ?? "").trim();
  const organization_name = String(
    formData.get("organization_name") ?? "",
  ).trim();
  const project_name = String(formData.get("project_name") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD").trim();
  const send_invite = formData.get("send_invite") === "on";

  if (!inquiryId) {
    return { ok: false, message: "Missing inquiry identifier." };
  }

  try {
    const result = await createApiClient({ accessToken }).adminConvertInquiry(
      inquiryId,
      {
        organization_name,
        project_name,
        currency,
        send_invite,
      },
    );
    revalidatePath("/inquiries");
    revalidatePath("/projects");
    revalidatePath("/overview");
    return {
      ok: true,
      message: send_invite
        ? `Created "${result.project_name}" under ${result.organization.name} and emailed the client portal magic link.`
        : `Created "${result.project_name}" under ${result.organization.name}.`,
      projectName: result.project_name,
      inviteUrl: result.invite_url ?? undefined,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to convert inquiry to client project.",
    };
  }
}

export async function syncCaseStudyGithubAction(
  id: string,
): Promise<{ ok: boolean; bodyMarkdown?: string; techStack?: string[]; message?: string }> {
  const { accessToken } = await requireAdminSession();
  if (!id) {
    return { ok: false, message: "Missing case study identifier." };
  }
  try {
    const updated = await createApiClient({
      accessToken,
    }).adminSyncCaseStudyGithubReadme(id);
    revalidatePath("/content");
    return {
      ok: true,
      bodyMarkdown: updated.body_markdown,
      techStack: updated.tech_stack,
      message: "Synced latest README from GitHub.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to sync README from GitHub.",
    };
  }
}

export async function markNotificationReadAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("notification_id") ?? "");
  if (!id) return;
  await createApiClient({ accessToken }).markNotificationRead(id);
  revalidatePath("/overview");
}

export async function markAllNotificationsReadAction() {
  const { accessToken } = await requireAdminSession();
  await createApiClient({ accessToken }).markAllNotificationsRead();
  revalidatePath("/overview");
}

export async function draftCaseStudyFromProjectAction(
  projectId: string,
): Promise<{ ok: boolean; title?: string; message?: string }> {
  const { accessToken } = await requireAdminSession();
  if (!projectId) {
    return { ok: false, message: "Missing project identifier." };
  }
  try {
    const created = await createApiClient({
      accessToken,
    }).adminDraftCaseStudyFromProject(projectId);
    revalidatePath("/content");
    revalidatePath("/overview");
    return {
      ok: true,
      title: created.title,
      message: `Drafted "${created.title}" in Case Studies.`,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to draft case study from project.",
    };
  }
}

function parseCommaList(raw: FormDataEntryValue | null): string[] {
  return String(raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseFeaturedOrder(raw: FormDataEntryValue | null): number {
  const parsed = Number.parseInt(String(raw ?? "0").trim(), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 220));
}

export async function createCaseStudyAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "").trim();
  const live_url = String(formData.get("live_url") ?? "").trim();
  const repo_url = String(formData.get("repo_url") ?? "").trim();
  const cover_image_url = String(formData.get("cover_image_url") ?? "").trim();
  const cover_image_alt =
    String(formData.get("cover_image_alt") ?? "").trim() || title;
  const featured_order = parseFeaturedOrder(formData.get("featured_order"));
  const status = String(formData.get("status") ?? "DRAFT");
  const tech_stack = parseCommaList(formData.get("tech_stack"));

  if (summary.length < 10) {
    return { ok: false, message: "Summary must be at least 10 characters." };
  }
  if (body_markdown.length < 10) {
    return {
      ok: false,
      message: "Case study content must be at least 10 characters.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminCreateCaseStudy({
      title,
      slug,
      category,
      summary,
      body_markdown,
      live_url,
      repo_url,
      cover_image_url,
      cover_image_alt,
      tech_stack,
      featured_order,
      status,
      linked_project_id: null,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Saved case study "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError ? error.detail : "Failed to save case study.",
    };
  }
}

export async function updateCaseStudyAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "").trim();
  const live_url = String(formData.get("live_url") ?? "").trim();
  const repo_url = String(formData.get("repo_url") ?? "").trim();
  const cover_image_url = String(formData.get("cover_image_url") ?? "").trim();
  const cover_image_alt =
    String(formData.get("cover_image_alt") ?? "").trim() || title;
  const featured_order = parseFeaturedOrder(formData.get("featured_order"));
  const status = String(formData.get("status") ?? "DRAFT");
  const tech_stack = parseCommaList(formData.get("tech_stack"));

  if (!id) {
    return { ok: false, message: "Missing case study identifier." };
  }
  if (title.length < 2) {
    return {
      ok: false,
      message: "Title must be at least 2 characters.",
    };
  }
  if (summary.length < 10) {
    return { ok: false, message: "Summary must be at least 10 characters." };
  }
  if (body_markdown.length < 10) {
    return {
      ok: false,
      message: "Case study content must be at least 10 characters.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminUpdateCaseStudy(id, {
      title,
      slug,
      category,
      summary,
      body_markdown,
      live_url,
      repo_url,
      cover_image_url,
      cover_image_alt,
      tech_stack,
      featured_order,
      status,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Updated case study "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to update case study.",
    };
  }
}

export async function deleteCaseStudyAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();

  if (!id) {
    return { ok: false, message: "Missing case study identifier." };
  }

  try {
    await createApiClient({ accessToken }).adminDeleteCaseStudy(id);
    revalidatePath("/content");
    revalidatePath("/overview");
    return {
      ok: true,
      message: title ? `Deleted "${title}".` : "Case study deleted.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to delete case study.",
    };
  }
}

export async function importCaseStudyFromGithubAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const repo_full_name = String(formData.get("repo_full_name") ?? "").trim();
  const status = String(formData.get("status") ?? "DRAFT");

  if (!repo_full_name) {
    return { ok: false, message: "Select a GitHub repository to import." };
  }

  try {
    const created = await createApiClient({
      accessToken,
    }).adminImportCaseStudyFromGithub({
      repo_full_name,
      status,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return {
      ok: true,
      message: `Imported "${created.title}" (${repo_full_name}) as ${created.status === "PUBLISHED" ? "Published" : "Draft"}.`,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to import repository from GitHub.",
    };
  }
}

export async function toggleCaseStudyStatusAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "");
  const nextStatus = String(formData.get("next_status") ?? "DRAFT");
  if (!id) return;
  await createApiClient({ accessToken }).adminUpdateCaseStudy(id, {
    status: nextStatus,
  });
  revalidatePath("/content");
  revalidatePath("/overview");
}

export async function createJournalEntryAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "").trim();
  const cover_image_url = String(formData.get("cover_image_url") ?? "").trim();
  const cover_image_alt =
    String(formData.get("cover_image_alt") ?? "").trim() || title;
  const status = String(formData.get("status") ?? "DRAFT");
  const tags = parseCommaList(formData.get("tags"));

  if (excerpt.length < 10) {
    return { ok: false, message: "Excerpt must be at least 10 characters." };
  }
  if (body_markdown.length < 10) {
    return {
      ok: false,
      message: "Article body must be at least 10 characters.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminCreateJournalEntry({
      title,
      slug,
      excerpt,
      body_markdown,
      cover_image_url,
      cover_image_alt,
      reading_time_minutes: estimateReadingMinutes(body_markdown),
      tags,
      status,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Saved journal article "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to save journal entry.",
    };
  }
}

export async function updateJournalEntryAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "").trim();
  const cover_image_url = String(formData.get("cover_image_url") ?? "").trim();
  const cover_image_alt =
    String(formData.get("cover_image_alt") ?? "").trim() || title;
  const status = String(formData.get("status") ?? "DRAFT");
  const tags = parseCommaList(formData.get("tags"));

  if (!id) {
    return { ok: false, message: "Missing journal article identifier." };
  }
  if (title.length < 2) {
    return {
      ok: false,
      message: "Title must be at least 2 characters.",
    };
  }
  if (excerpt.length < 10) {
    return { ok: false, message: "Excerpt must be at least 10 characters." };
  }
  if (body_markdown.length < 10) {
    return {
      ok: false,
      message: "Article body must be at least 10 characters.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminUpdateJournalEntry(id, {
      title,
      slug,
      excerpt,
      body_markdown,
      cover_image_url,
      cover_image_alt,
      reading_time_minutes: estimateReadingMinutes(body_markdown),
      tags,
      status,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Updated journal article "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to update journal entry.",
    };
  }
}

export async function deleteJournalEntryAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();

  if (!id) {
    return { ok: false, message: "Missing journal article identifier." };
  }

  try {
    await createApiClient({ accessToken }).adminDeleteJournalEntry(id);
    revalidatePath("/content");
    revalidatePath("/overview");
    return {
      ok: true,
      message: title ? `Deleted "${title}".` : "Journal article deleted.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to delete journal entry.",
    };
  }
}

export async function toggleJournalStatusAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("id") ?? "");
  const nextStatus = String(formData.get("next_status") ?? "DRAFT");
  if (!id) return;
  await createApiClient({ accessToken }).adminUpdateJournalEntry(id, {
    status: nextStatus,
  });
  revalidatePath("/content");
  revalidatePath("/overview");
}

export async function createClientOrgAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const billing_email = String(formData.get("billing_email") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD");

  try {
    await createApiClient({ accessToken }).createClient({
      name,
      slug,
      billing_email,
      currency,
      website: "",
      internal_notes: "",
    });
    revalidatePath("/projects");
    revalidatePath("/overview");
    return { ok: true, message: `Created client organization "${name}".` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.detail : "Failed to create client.",
    };
  }
}

export async function issueClientInviteAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const email = String(formData.get("email") ?? "").trim();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const organization_id = String(formData.get("organization_id") ?? "").trim() || null;

  try {
    const invite = await createApiClient({ accessToken }).createInvite({
      email,
      full_name,
      organization_id,
      ttl_hours: 72,
    });
    return {
      ok: true,
      message: `Invitation created and emailed to ${email}.`,
      inviteUrl: invite.magic_link_url ?? undefined,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.detail : "Failed to create invite.",
    };
  }
}

export async function createProjectAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const organization_id = String(formData.get("organization_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const repo_full_name = String(formData.get("repo_full_name") ?? "").trim();

  try {
    await createApiClient({ accessToken }).adminCreateProject({
      organization_id,
      name,
      slug,
      summary,
      status: "ACTIVE",
      repo_full_name,
      staging_url: "",
      production_url: "",
      target_launch_date: null,
    });
    revalidatePath("/projects");
    revalidatePath("/overview");
    return { ok: true, message: `Created project "${name}".` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.detail : "Failed to create project.",
    };
  }
}

export async function updateProjectAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const status = String(formData.get("status") ?? "ACTIVE").trim();
  const repo_full_name = String(formData.get("repo_full_name") ?? "").trim();
  const staging_url = String(formData.get("staging_url") ?? "").trim();
  const production_url = String(formData.get("production_url") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const targetRaw = String(formData.get("target_launch_date") ?? "").trim();

  if (!projectId || name.length < 2) {
    return { ok: false, message: "Project name is required." };
  }

  try {
    await createApiClient({ accessToken }).adminUpdateProject(projectId, {
      name,
      status,
      repo_full_name,
      staging_url,
      production_url,
      summary,
      target_launch_date: targetRaw || null,
    });
    revalidatePath("/projects");
    revalidatePath("/overview");
    revalidatePath("/portal");
    return { ok: true, message: `Updated project "${name}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError ? error.detail : "Failed to update project.",
    };
  }
}

export async function deleteProjectAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "").trim();
  if (!projectId) {
    return { ok: false, message: "Missing project identifier." };
  }
  try {
    await createApiClient({ accessToken }).adminDeleteProject(projectId);
    revalidatePath("/projects");
    revalidatePath("/overview");
    revalidatePath("/portal");
    return { ok: true, message: "Project deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError ? error.detail : "Failed to delete project.",
    };
  }
}

export async function createMilestoneAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  if (!projectId || !title) return;
  await createApiClient({ accessToken }).adminCreateMilestone(projectId, {
    title,
    description: "",
    order: 0,
    status: "PENDING",
    due_date: null,
    invoice_amount: null,
    invoice_status: "NONE",
    payment_url: "",
  });
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function cycleMilestoneStatusAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const milestoneId = String(formData.get("milestone_id") ?? "");
  const nextStatus = String(formData.get("next_status") ?? "IN_PROGRESS");
  if (!milestoneId) return;
  await createApiClient({ accessToken }).adminUpdateMilestone(milestoneId, {
    status: nextStatus,
  });
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function updateMilestoneAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const milestoneId = String(formData.get("milestone_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status = String(formData.get("status") ?? "PENDING").trim();
  const dueDateRaw = String(formData.get("due_date") ?? "").trim();
  const amountRaw = String(formData.get("invoice_amount") ?? "").trim();
  const invoice_status = String(formData.get("invoice_status") ?? "NONE").trim();
  const payment_url = String(formData.get("payment_url") ?? "").trim();

  if (!milestoneId || title.length < 2) {
    return { ok: false, message: "Milestone title is required." };
  }

  let invoice_amount: number | null = null;
  if (amountRaw) {
    const parsed = Number.parseFloat(amountRaw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { ok: false, message: "Enter a valid non-negative invoice amount." };
    }
    invoice_amount = parsed;
  }

  try {
    await createApiClient({ accessToken }).adminUpdateMilestone(milestoneId, {
      title,
      description,
      status,
      due_date: dueDateRaw || null,
      invoice_amount,
      invoice_status,
      payment_url,
    });
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true, message: `Updated milestone "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to update milestone.",
    };
  }
}

export async function deleteMilestoneAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const milestoneId = String(formData.get("milestone_id") ?? "").trim();
  if (!milestoneId) return;
  await createApiClient({ accessToken }).adminDeleteMilestone(milestoneId);
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function createTaskAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const priority = String(formData.get("priority") ?? "MEDIUM");
  const milestoneIdRaw = String(formData.get("milestone_id") ?? "").trim();
  const is_client_visible = formData.get("is_client_visible") === "on";
  const internal_notes = String(formData.get("internal_notes") ?? "").trim();
  if (!projectId || !title) return;

  await createApiClient({ accessToken }).adminCreateTask(projectId, {
    milestone_id: milestoneIdRaw || null,
    title,
    description: "",
    status: "IN_PROGRESS",
    priority,
    is_client_visible,
    internal_notes,
    due_date: null,
  });
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function updateTaskQuickAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const taskId = String(formData.get("task_id") ?? "");
  if (!taskId) return;

  const status = formData.get("status");
  const visible = formData.get("is_client_visible");

  await createApiClient({ accessToken }).adminUpdateTask(taskId, {
    ...(typeof status === "string" ? { status } : {}),
    ...(typeof visible === "string"
      ? { is_client_visible: visible === "true" }
      : {}),
  });
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function updateTaskAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const taskId = String(formData.get("task_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status = String(formData.get("status") ?? "IN_PROGRESS").trim();
  const priority = String(formData.get("priority") ?? "MEDIUM").trim();
  const milestoneIdRaw = String(formData.get("milestone_id") ?? "").trim();
  const is_client_visible = formData.get("is_client_visible") === "on";
  const internal_notes = String(formData.get("internal_notes") ?? "").trim();
  const dueDateRaw = String(formData.get("due_date") ?? "").trim();

  if (!taskId || title.length < 2) {
    return { ok: false, message: "Task title is required." };
  }

  try {
    await createApiClient({ accessToken }).adminUpdateTask(taskId, {
      title,
      description,
      status,
      priority,
      milestone_id: milestoneIdRaw || null,
      is_client_visible,
      internal_notes,
      due_date: dueDateRaw || null,
    });
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true, message: `Updated task "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError ? error.detail : "Failed to update task.",
    };
  }
}

export async function deleteTaskAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const taskId = String(formData.get("task_id") ?? "").trim();
  if (!taskId) return;
  await createApiClient({ accessToken }).adminDeleteTask(taskId);
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function createAdminTaskCommentAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const taskId = String(formData.get("task_id") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!taskId || !body) return;
  await createApiClient({ accessToken }).portalCreateTaskComment(taskId, body);
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function deleteProjectDocumentAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const documentId = String(formData.get("document_id") ?? "").trim();
  if (!documentId) return;
  await createApiClient({ accessToken }).adminDeleteDocument(documentId);
  revalidatePath("/projects");
  revalidatePath("/portal");
}

export async function updateClientOrgAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const orgId = String(formData.get("organization_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const billing_email = String(formData.get("billing_email") ?? "").trim();
  const website = String(formData.get("website") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD").trim();
  const internal_notes = String(formData.get("internal_notes") ?? "").trim();

  if (!orgId || name.length < 2) {
    return { ok: false, message: "Organization name is required." };
  }

  try {
    await createApiClient({ accessToken }).updateClient(orgId, {
      name,
      billing_email,
      website,
      currency,
      internal_notes,
    });
    revalidatePath("/projects");
    revalidatePath("/overview");
    revalidatePath("/portal");
    return { ok: true, message: `Updated organization "${name}".` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to update organization.",
    };
  }
}

export async function deleteClientOrgAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const orgId = String(formData.get("organization_id") ?? "").trim();
  if (!orgId) {
    return { ok: false, message: "Missing organization identifier." };
  }
  try {
    await createApiClient({ accessToken }).deleteClient(orgId);
    revalidatePath("/projects");
    revalidatePath("/overview");
    revalidatePath("/portal");
    return { ok: true, message: "Client organization deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to delete organization.",
    };
  }
}

export async function revokeClientInviteAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const inviteId = String(formData.get("invite_id") ?? "").trim();
  if (!inviteId) return;
  await createApiClient({ accessToken }).revokeInvite(inviteId);
  revalidatePath("/projects");
}

export async function resendClientInviteAction(
  inviteId: string,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  if (!inviteId) {
    return { ok: false, message: "Missing invitation identifier." };
  }
  try {
    const invite = await createApiClient({ accessToken }).resendInvite(inviteId);
    revalidatePath("/projects");
    return {
      ok: true,
      message: `Fresh invitation link generated for ${invite.email}.`,
      inviteUrl: invite.magic_link_url ?? undefined,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to resend invitation.",
    };
  }
}

export async function listInvitesPageAction(
  offset = 0,
  limit = 50,
): Promise<{ ok: boolean; data?: InviteListOut; message?: string }> {
  const { accessToken } = await requireAdminSession();
  try {
    const data = await createApiClient({ accessToken }).listInvites({
      limit,
      offset,
    });
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to load invitations.",
    };
  }
}

export async function createTestimonialAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const author_name = String(formData.get("author_name") ?? "").trim();
  const author_role = String(formData.get("author_role") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const quote = String(formData.get("quote") ?? "").trim();
  const status = String(formData.get("status") ?? "DRAFT").trim();
  const rawOrder = Number.parseInt(
    String(formData.get("featured_order") ?? "0"),
    10,
  );
  const featured_order = Number.isFinite(rawOrder) ? Math.max(0, rawOrder) : 0;

  if (author_name.length < 2 || quote.length < 10) {
    return {
      ok: false,
      message: "Author name (2+ chars) and quote (10+ chars) are required.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminCreateTestimonial({
      author_name,
      author_role,
      company,
      quote,
      status,
      featured_order,
    });
    revalidatePath("/content");
    return { ok: true, message: `Added testimonial from ${author_name}.` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to create testimonial.",
    };
  }
}

export async function updateTestimonialAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  void _prev;
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("testimonial_id") ?? "").trim();
  const author_name = String(formData.get("author_name") ?? "").trim();
  const author_role = String(formData.get("author_role") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const quote = String(formData.get("quote") ?? "").trim();
  const status = String(formData.get("status") ?? "DRAFT").trim();
  const rawOrder = Number.parseInt(
    String(formData.get("featured_order") ?? "0"),
    10,
  );
  const featured_order = Number.isFinite(rawOrder) ? Math.max(0, rawOrder) : 0;

  if (!id || author_name.length < 2 || quote.length < 10) {
    return {
      ok: false,
      message: "Author name (2+ chars) and quote (10+ chars) are required.",
    };
  }

  try {
    await createApiClient({ accessToken }).adminUpdateTestimonial(id, {
      author_name,
      author_role,
      company,
      quote,
      status,
      featured_order,
    });
    revalidatePath("/content");
    return { ok: true, message: `Updated testimonial from ${author_name}.` };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to update testimonial.",
    };
  }
}

export async function toggleTestimonialStatusAction(
  formData: FormData,
): Promise<void> {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("testimonial_id") ?? "").trim();
  const nextStatus = String(formData.get("next_status") ?? "DRAFT").trim();
  if (!id) return;
  await createApiClient({ accessToken }).adminUpdateTestimonial(id, {
    status: nextStatus,
  });
  revalidatePath("/content");
}

export async function deleteTestimonialAction(
  id: string,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminDeleteTestimonial(id);
    revalidatePath("/content");
    return { ok: true, message: "Testimonial deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Failed to delete testimonial.",
    };
  }
}

export async function createMilestoneCheckoutAction(
  milestoneId: string,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  if (!milestoneId) {
    return { ok: false, message: "Missing milestone identifier." };
  }
  try {
    const updated = await createApiClient({
      accessToken,
    }).adminCreateMilestoneCheckout(milestoneId);
    revalidatePath("/projects");
    revalidatePath("/portal");
    return {
      ok: true,
      message: "Bachs.io checkout link created and invoice marked Sent.",
      paymentUrl: updated.payment_url,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof ApiError
          ? error.detail
          : "Could not create Bachs.io checkout link.",
    };
  }
}
