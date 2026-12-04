"use server";

import { revalidatePath } from "next/cache";
import { ApiError, createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface TaskBoardActionResult {
  ok: boolean;
  message?: string;
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.detail || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export async function createBoardTaskAction(
  _prev: TaskBoardActionResult,
  formData: FormData,
): Promise<TaskBoardActionResult> {
  const { accessToken } = await requireAdminSession();
  const projectId = String(formData.get("project_id") ?? "").trim();
  const milestoneId = String(formData.get("milestone_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status = String(formData.get("status") ?? "BACKLOG").trim();
  const priority = String(formData.get("priority") ?? "MEDIUM").trim();
  const dueDate = String(formData.get("due_date") ?? "").trim();
  const internalNotes = String(formData.get("internal_notes") ?? "").trim();
  const isClientVisible = formData.get("is_client_visible") === "on";

  if (!projectId || title.length < 2) {
    return { ok: false, message: "Project and task title are required." };
  }

  try {
    await createApiClient({ accessToken }).adminCreateTask(projectId, {
      milestone_id: milestoneId || null,
      title,
      description,
      status,
      priority,
      due_date: dueDate || null,
      internal_notes: internalNotes,
      is_client_visible: isClientVisible,
    });
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true, message: `Created task "${title}".` };
  } catch (err) {
    return { ok: false, message: extractError(err, "Failed to create task.") };
  }
}

export async function moveTaskStatusAction(
  taskId: string,
  status: string,
): Promise<TaskBoardActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateTask(taskId, { status });
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "Failed to move task.") };
  }
}

export async function toggleTaskClientVisibilityAction(
  taskId: string,
  isClientVisible: boolean,
): Promise<TaskBoardActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminUpdateTask(taskId, {
      is_client_visible: isClientVisible,
    });
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "Failed to update client visibility."),
    };
  }
}

export async function deleteBoardTaskAction(
  taskId: string,
): Promise<TaskBoardActionResult> {
  const { accessToken } = await requireAdminSession();
  try {
    await createApiClient({ accessToken }).adminDeleteTask(taskId);
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "Failed to delete task.") };
  }
}
