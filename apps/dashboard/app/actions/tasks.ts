"use server";

import { revalidatePath } from "next/cache";
import {
  ApiError,
  createApiClient,
  type PlanGoalCreateIn,
  type PlanGoalUpdateIn,
  type StandaloneTaskCreateIn,
  type StandaloneTaskUpdateIn,
  type SubtaskCreateIn,
  type SubtaskUpdateIn,
} from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";

export interface TaskActionResult {
  ok: boolean;
  message: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.detail || error.message;
  }
  return fallback;
}

export async function createTaskFullAction(
  payload: StandaloneTaskCreateIn,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminCreateTaskStandalone(payload);
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    revalidatePath("/overview");
    return { ok: true, message: "Task created." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not create task."),
    };
  }
}

export async function updateTaskFullAction(
  taskId: string,
  payload: Partial<StandaloneTaskUpdateIn>,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminPatchTaskDetails(
      taskId,
      payload,
    );
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    revalidatePath("/overview");
    return { ok: true, message: "Task updated." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not update task."),
    };
  }
}

export async function deleteBoardTaskAction(
  taskId: string,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminDeleteTask(taskId);
    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath("/portal");
    revalidatePath("/overview");
    return { ok: true, message: "Task deleted." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not delete task."),
    };
  }
}

export async function createSubtaskAction(
  taskId: string,
  payload: SubtaskCreateIn,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminCreateSubtask(taskId, payload);
    revalidatePath("/tasks");
    return { ok: true, message: "Subtask added." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not create subtask."),
    };
  }
}

export async function updateSubtaskAction(
  subtaskId: string,
  payload: Partial<SubtaskUpdateIn>,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminUpdateSubtask(
      subtaskId,
      payload,
    );
    revalidatePath("/tasks");
    return { ok: true, message: "Subtask updated." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not update subtask."),
    };
  }
}

export async function deleteSubtaskAction(
  subtaskId: string,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminDeleteSubtask(subtaskId);
    revalidatePath("/tasks");
    return { ok: true, message: "Subtask removed." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not delete subtask."),
    };
  }
}

export async function createPlanAction(
  payload: PlanGoalCreateIn,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminCreatePlan(payload);
    revalidatePath("/tasks");
    return { ok: true, message: "Plan created." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not create plan."),
    };
  }
}

export async function updatePlanAction(
  planId: string,
  payload: Partial<PlanGoalUpdateIn>,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminUpdatePlan(planId, payload);
    revalidatePath("/tasks");
    return { ok: true, message: "Plan updated." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not update plan."),
    };
  }
}

export async function deletePlanAction(
  planId: string,
): Promise<TaskActionResult> {
  try {
    const { accessToken } = await requireAdminSession();
    await createApiClient({ accessToken }).adminDeletePlan(planId);
    revalidatePath("/tasks");
    return { ok: true, message: "Plan deleted." };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error, "Could not delete plan."),
    };
  }
}
