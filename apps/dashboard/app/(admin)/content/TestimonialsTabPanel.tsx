"use client";

import { useActionState, useId, useState, useTransition } from "react";
import {
  IconAlertTriangle,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconMessageStar,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import type { TestimonialAdminOut } from "@lerhem/api-client";
import {
  Button,
  Card,
  Input,
  ModalDialog,
  ResponsiveTable,
  Textarea,
} from "@lerhem/ui";
import {
  createTestimonialAction,
  deleteTestimonialAction,
  toggleTestimonialStatusAction,
  updateTestimonialAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";

const initialResult: ActionResult = { ok: false };

function TestimonialEditorForm({
  testimonial,
  editorSession,
  onSuccess,
  onClose,
}: {
  testimonial: TestimonialAdminOut | null;
  editorSession: number;
  onSuccess: (msg: string) => void;
  onClose: (session?: number) => void;
}) {
  const statusId = useId();
  const [prevResult, setPrevResult] = useState<ActionResult | null>(null);
  const [state, formAction, pending] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const originSession = editorSession;
      const result = testimonial
        ? await updateTestimonialAction(prev, formData)
        : await createTestimonialAction(prev, formData);
      setPrevResult(result);
      if (result.ok) {
        onSuccess(result.message ?? "Saved testimonial.");
        onClose(originSession);
      }
      return result;
    },
    initialResult,
  );
  const displayState = prevResult ?? state;

  return (
    <form action={formAction} className="space-y-4">
      {testimonial && (
        <input type="hidden" name="testimonial_id" value={testimonial.id} />
      )}

      {displayState.message && !displayState.ok && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {displayState.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          name="author_name"
          label="Client / Author Name"
          required
          minLength={2}
          defaultValue={testimonial?.author_name ?? ""}
          placeholder="Adaobi Okafor"
        />
        <Input
          name="author_role"
          label="Role / Title"
          defaultValue={testimonial?.author_role ?? ""}
          placeholder="CTO"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          name="company"
          label="Company / Organization"
          defaultValue={testimonial?.company ?? ""}
          placeholder="FinGrid"
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={statusId}
              className="text-sm font-medium text-foreground"
            >
              Visibility
            </label>
            <select
              id={statusId}
              name="status"
              defaultValue={testimonial?.status ?? "DRAFT"}
              className="form-control rounded-xl border border-input bg-background px-3 py-3 text-sm text-foreground"
            >
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
            </select>
          </div>

          <Input
            type="number"
            min="0"
            name="featured_order"
            label="Order"
            defaultValue={String(testimonial?.featured_order ?? 0)}
          />
        </div>
      </div>

      <Textarea
        name="quote"
        label="Testimonial Quote"
        required
        minLength={10}
        rows={4}
        defaultValue={testimonial?.quote ?? ""}
        placeholder="What stood out about working together and shipping the product?"
      />

      <div className="flex justify-end gap-2.5 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={() => onClose()}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>
            {pending
              ? "Saving…"
              : testimonial
                ? "Save Changes"
                : "Create Testimonial"}
          </span>
        </Button>
      </div>
    </form>
  );
}

export default function TestimonialsTabPanel({
  testimonials,
  editorOpen,
  editing,
  editorSession,
  onOpenNew,
  onOpenEdit,
  onCloseEditor,
  onBanner,
}: {
  testimonials: TestimonialAdminOut[];
  editorOpen: boolean;
  editing: TestimonialAdminOut | null;
  editorSession: number;
  onOpenNew: () => void;
  onOpenEdit: (item: TestimonialAdminOut) => void;
  onCloseEditor: (session?: number) => void;
  onBanner: (msg: string) => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<TestimonialAdminOut | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState("");
  const [deletePending, startDeleteTransition] = useTransition();

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    startDeleteTransition(async () => {
      const res = await deleteTestimonialAction(deleteTarget.id);
      if (res.ok) {
        onBanner(
          res.message ?? `Deleted testimonial from "${deleteTarget.author_name}".`,
        );
        setDeleteTarget(null);
      } else {
        setDeleteError(res.message ?? "Failed to delete testimonial.");
      }
    });
  }

  return (
    <>
      {testimonials.length === 0 ? (
        <Card className="space-y-4 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconMessageStar size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">No testimonials yet</p>
            <p className="max-w-prose">
              Client reviews submitted from completed portal projects appear
              here as drafts. While empty, the Testimonials section stays cleanly
              hidden on lerhem.dev.
            </p>
          </div>
          <Button variant="primary" onClick={onOpenNew}>
            <IconPlus size={16} stroke={2} aria-hidden="true" />
            <span>New Testimonial</span>
          </Button>
        </Card>
      ) : (
        <ResponsiveTable
          caption="Client testimonials"
          headers={["Author", "Quote", "Status", "Actions"]}
        >
          {testimonials.map((item) => {
            const isPublished = item.status === "PUBLISHED";
            return (
              <tr key={item.id}>
                <th
                  scope="row"
                  className="px-4 py-3.5 text-start font-medium text-foreground"
                >
                  <div>{item.author_name}</div>
                  {(item.author_role || item.company) && (
                    <p className="text-xs font-normal text-muted-foreground">
                      {[item.author_role, item.company]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {item.project_name && (
                    <p className="text-[11px] font-normal text-muted-foreground">
                      Project: {item.project_name}
                    </p>
                  )}
                </th>
                <td
                  data-label="Quote"
                  className="max-w-md px-4 py-3.5 text-sm text-muted-foreground"
                >
                  <p className="line-clamp-2">&ldquo;{item.quote}&rdquo;</p>
                </td>
                <td data-label="Status" className="px-4 py-3.5">
                  <StatusBadge status={item.status} />
                </td>
                <td data-label="Actions" className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenEdit(item)}
                      aria-label={`Edit testimonial from "${item.author_name}"`}
                    >
                      <IconPencil size={14} stroke={1.75} aria-hidden="true" />
                      <span>Edit</span>
                    </Button>

                    <form action={toggleTestimonialStatusAction}>
                      <input
                        type="hidden"
                        name="testimonial_id"
                        value={item.id}
                      />
                      <input
                        type="hidden"
                        name="next_status"
                        value={isPublished ? "DRAFT" : "PUBLISHED"}
                      />
                      <SubmitButton
                        variant={isPublished ? "ghost" : "outline"}
                        size="sm"
                        pendingLabel={isPublished ? "Updating…" : "Publishing…"}
                        aria-label={`${isPublished ? "Unpublish" : "Publish"} testimonial from "${item.author_name}"`}
                      >
                        {isPublished ? (
                          <>
                            <IconEyeOff
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Unpublish</span>
                          </>
                        ) : (
                          <>
                            <IconEye
                              size={14}
                              stroke={1.75}
                              aria-hidden="true"
                            />
                            <span>Publish</span>
                          </>
                        )}
                      </SubmitButton>
                    </form>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        setDeleteError("");
                        setDeleteTarget(item);
                      }}
                      aria-label={`Delete testimonial from "${item.author_name}"`}
                    >
                      <IconTrash size={14} stroke={1.75} aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Delete</span>
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </ResponsiveTable>
      )}

      <ModalDialog
        open={editorOpen}
        onClose={() => onCloseEditor()}
        lightDismiss={false}
        title={
          editing ? `Edit Testimonial: ${editing.author_name}` : "New Testimonial"
        }
        description="Manage client quotes featured on lerhem.dev when published."
      >
        {editorOpen && (
          <TestimonialEditorForm
            key={`${editing?.id ?? "new"}-${editorSession}`}
            testimonial={editing}
            editorSession={editorSession}
            onSuccess={onBanner}
            onClose={onCloseEditor}
          />
        )}
      </ModalDialog>

      <ModalDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deletePending) {
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
        title="Delete Testimonial?"
        description="This permanently removes the testimonial and revalidates the public portfolio."
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/10 p-3.5 text-sm text-foreground">
              <IconAlertTriangle
                size={18}
                stroke={1.75}
                className="mt-0.5 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <p>
                Remove testimonial from{" "}
                <strong className="font-semibold">
                  {deleteTarget.author_name}
                </strong>
                ? This action cannot be undone.
              </p>
            </div>
            {deleteError && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
              >
                {deleteError}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                disabled={deletePending}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={deletePending}
                className="bg-destructive text-background hover:opacity-90"
                onClick={handleConfirmDelete}
              >
                <IconTrash size={15} stroke={1.75} aria-hidden="true" />
                <span>{deletePending ? "Deleting…" : "Confirm Delete"}</span>
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
