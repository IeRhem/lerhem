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
