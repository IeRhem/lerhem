"use server";

import { revalidatePath } from "next/cache";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { requireSession } from "@/lib/session";

export interface CommentActionState {
  error?: string;
  ok?: boolean;
}

export async function submitPortalCommentAction(
  _prev: CommentActionState,
  formData: FormData,
): Promise<CommentActionState> {
  const { accessToken } = await requireSession();
  const taskId = String(formData.get("task_id") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!taskId || !body) {
    return { error: "Please write a comment before sending." };
  }

  try {
    await createApiClient({ accessToken }).portalCreateTaskComment(taskId, body);
    revalidatePath("/portal");
    return { ok: true };
  } catch (error) {
    return {
      error:
        error instanceof ApiError ? error.detail : "Could not post comment.",
    };
  }
}

export async function approveMilestoneAction(formData: FormData) {
  const { accessToken } = await requireSession();
  const milestoneId = String(formData.get("milestone_id") ?? "").trim();
  if (!milestoneId) return;
  await createApiClient({ accessToken }).portalApproveMilestone(milestoneId);
  revalidatePath("/portal");
  revalidatePath("/projects");
}

export async function markPortalNotificationReadAction(formData: FormData) {
  const { accessToken } = await requireSession();
  const notificationId = String(formData.get("notification_id") ?? "").trim();
  if (!notificationId) return;
  await createApiClient({ accessToken }).markNotificationRead(notificationId);
  revalidatePath("/portal");
}

export async function markAllPortalNotificationsReadAction() {
  const { accessToken } = await requireSession();
  await createApiClient({ accessToken }).markAllNotificationsRead();
  revalidatePath("/portal");
}

export async function submitPortalTestimonialAction(
  _prev: CommentActionState,
  formData: FormData,
): Promise<CommentActionState> {
  void _prev;
  const { accessToken } = await requireSession();
  const slug = String(formData.get("project_slug") ?? "").trim();
  const author_role = String(formData.get("author_role") ?? "").trim();
  const quote = String(formData.get("quote") ?? "").trim();

  if (!slug || quote.length < 10) {
    return {
      error: "Please write at least 10 characters in your testimonial.",
    };
  }

  try {
    await createApiClient({ accessToken }).portalSubmitTestimonial(slug, {
      author_role,
      quote,
    });
    revalidatePath("/portal");
    revalidatePath("/content");
    return { ok: true };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.detail
          : "Could not submit testimonial.",
    };
  }
}
