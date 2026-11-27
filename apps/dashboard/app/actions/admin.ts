"use server";

import { revalidatePath } from "next/cache";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface ActionResult {
  ok: boolean;
  message?: string;
  inviteUrl?: string;
}

export async function updateSiteSettingsAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const contact_email = String(formData.get("contact_email") ?? "").trim();
  const whatsapp_number = String(formData.get("whatsapp_number") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const prefer_whatsapp_on_contact =
    formData.get("prefer_whatsapp_on_contact") === "on";

  try {
    await createApiClient({ accessToken }).adminUpdateSiteSettings({
      contact_email,
      whatsapp_number,
      location,
      prefer_whatsapp_on_contact,
    });
    revalidatePath("/content");
    return {
      ok: true,
      message:
        "Saved public contact settings and revalidated lerhem.dev/contact.",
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

export async function markNotificationReadAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const id = String(formData.get("notification_id") ?? "");
  if (!id) return;
  await createApiClient({ accessToken }).markNotificationRead(id);
  revalidatePath("/overview");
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
  });
  revalidatePath("/projects");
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
}

export async function createTaskAction(formData: FormData) {
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const priority = String(formData.get("priority") ?? "MEDIUM");
  const is_client_visible = formData.get("is_client_visible") === "on";
  const internal_notes = String(formData.get("internal_notes") ?? "").trim();
  if (!projectId || !title) return;

  await createApiClient({ accessToken }).adminCreateTask(projectId, {
    milestone_id: null,
    title,
    description: "",
    status: "IN_PROGRESS",
    priority,
    is_client_visible,
    internal_notes,
    due_date: null,
  });
  revalidatePath("/projects");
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
}
