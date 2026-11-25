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
    revalidatePath("/settings");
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

export async function createCaseStudyAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { accessToken } = await requireAdminSession();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "");
  const live_url = String(formData.get("live_url") ?? "").trim();
  const repo_url = String(formData.get("repo_url") ?? "").trim();
  const cover_image_url = String(formData.get("cover_image_url") ?? "").trim();
  const status = String(formData.get("status") ?? "DRAFT");
  const techRaw = String(formData.get("tech_stack") ?? "");
  const tech_stack = techRaw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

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
      cover_image_alt: title,
      tech_stack,
      featured_order: 0,
      status,
      linked_project_id: null,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Saved case study "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.detail : "Failed to save case study.",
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
  const { accessToken } = await requireAdminSession();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const body_markdown = String(formData.get("body_markdown") ?? "");
  const status = String(formData.get("status") ?? "DRAFT");
  const tagsRaw = String(formData.get("tags") ?? "");
  const tags = tagsRaw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  try {
    await createApiClient({ accessToken }).adminCreateJournalEntry({
      title,
      slug,
      excerpt,
      body_markdown,
      cover_image_url: "",
      cover_image_alt: title,
      reading_time_minutes: Math.max(1, Math.ceil(body_markdown.split(/\s+/).length / 220)),
      tags,
      status,
    });
    revalidatePath("/content");
    revalidatePath("/overview");
    return { ok: true, message: `Saved journal article "${title}".` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.detail : "Failed to save journal entry.",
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
