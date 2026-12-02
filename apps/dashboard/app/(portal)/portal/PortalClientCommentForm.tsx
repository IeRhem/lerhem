"use client";

import { useActionState } from "react";
import { IconSend } from "@tabler/icons-react";
import { Button, Input } from "@lerhem/ui";
import {
  submitPortalCommentAction,
  type CommentActionState,
} from "@/app/actions/portal";

const initialState: CommentActionState = {};

export default function PortalClientCommentForm({
  taskId,
  taskTitle,
}: {
  taskId: string;
  taskTitle: string;
}) {
  const [state, action, pending] = useActionState(
    submitPortalCommentAction,
    initialState,
  );

  return (
    <form action={action} method="POST" className="mt-3 space-y-2">
      <input type="hidden" name="task_id" value={taskId} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            name="body"
            label={`Leave feedback on "${taskTitle}"`}
            required
          />
        </div>
        <Button type="submit" variant="outline" size="md" disabled={pending}>
          <IconSend size={14} stroke={1.75} aria-hidden="true" />
          <span>{pending ? "Posting…" : "Comment"}</span>
        </Button>
      </div>
      {state.error && (
        <p role="alert" aria-live="polite" className="text-xs text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
