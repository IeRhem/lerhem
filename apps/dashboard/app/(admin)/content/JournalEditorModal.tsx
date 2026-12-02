"use client";

import { useActionState, useId, useState } from "react";
import { IconCheck, IconPencil, IconRefresh } from "@tabler/icons-react";
import type { JournalEntryAdminOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createJournalEntryAction,
  updateJournalEntryAction,
  type ActionResult,
} from "@/app/actions/admin";
import BannerImageUploader from "@/components/BannerImageUploader";
import CommaTagInput from "@/components/CommaTagInput";
import TiptapMarkdownEditor from "@/components/TiptapMarkdownEditor";

const initialResult: ActionResult = { ok: false };

function slugifyTitle(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 165);
}

function JournalEditorForm({
  entry,
  onClose,
}: {
  entry: JournalEntryAdminOut | null;
  onClose: () => void;
}) {
  const isEdit = entry !== null;
  const radioIdPrefix = useId();
  const actionFn = isEdit ? updateJournalEntryAction : createJournalEntryAction;
  const [state, formAction, pending] = useActionState(actionFn, initialResult);

  const [title, setTitle] = useState(entry?.title ?? "");
  const [slug, setSlug] = useState(entry?.slug ?? "");
  const [autoSyncSlug, setAutoSyncSlug] = useState(
    !isEdit || entry.status === "DRAFT",
  );
  const [showSlugEditor, setShowSlugEditor] = useState(false);

  const [excerpt, setExcerpt] = useState(entry?.excerpt ?? "");
  const [tags, setTags] = useState(entry ? entry.tags.join(", ") : "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    entry?.cover_image_url ?? "",
  );
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    entry?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
  );

  const initialMarkdown =
    entry?.body_markdown ?? "## Context\n\nWrite your technical notes here.";

  return (
    <form action={formAction} className="space-y-5">
      {isEdit && <input type="hidden" name="id" value={entry.id} />}
      {!showSlugEditor && <input type="hidden" name="slug" value={slug} />}

      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          aria-live="polite"
          className={`rounded-xl p-3 text-sm font-medium ${
            state.ok
              ? "bg-primary/20 text-foreground"
              : "border border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {state.message}
        </p>
      )}

      <Input
        name="title"
        label="Article title"
        required
        value={title}
        onChange={(e) => {
          const nextTitle = e.currentTarget.value;
          setTitle(nextTitle);
          if (autoSyncSlug) {
            setSlug(slugifyTitle(nextTitle));
          }
        }}
      />

      {/* Automatic URL Slug Preview */}
      <div className="space-y-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-medium text-muted-foreground">
              Public URL:
            </span>
            <code className="rounded-md bg-background px-2 py-0.5 font-mono text-foreground">
              /journal/{slug || "auto-generated-from-title"}
            </code>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {autoSyncSlug ? "Auto from title" : "Locked"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!autoSyncSlug && (
              <button
                type="button"
                onClick={() => {
                  setAutoSyncSlug(true);
                  setSlug(slugifyTitle(title));
                  setShowSlugEditor(false);
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <IconRefresh size={12} stroke={1.75} aria-hidden="true" />
                <span>Sync from title</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSlugEditor((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <IconPencil size={12} stroke={1.75} aria-hidden="true" />
              <span>{showSlugEditor ? "Done" : "Customize"}</span>
            </button>
          </div>
        </div>

        {showSlugEditor && (
          <Input
            name="slug"
            label="Custom URL slug"
            identifierField
            hint="Leave blank to auto-generate from the title."
            value={slug}
            onChange={(e) => {
              setAutoSyncSlug(false);
              setSlug(e.currentTarget.value);
            }}
          />
        )}
      </div>

      <BannerImageUploader
        name="cover_image_url"
        label="Banner image"
        value={coverImageUrl}
        onChange={setCoverImageUrl}
        altText={title}
      />

      <Textarea
        name="excerpt"
        label="Short excerpt"
        rows={2}
        required
        minLength={10}
        value={excerpt}
        onChange={(e) => setExcerpt(e.currentTarget.value)}
      />

      <CommaTagInput
        name="tags"
        label="Tags"
        value={tags}
        onChange={setTags}
        placeholder="Payments, Architecture, Django"
        hint="Separate each tag with a comma."
      />

      <TiptapMarkdownEditor
        name="body_markdown"
        label="Article content"
        initialMarkdown={initialMarkdown}
        required
        placeholder="Write your technical article in rich text or Markdown…"
        helperText="Supports headings, lists, links, blockquotes, and fenced code blocks rendered with Shiki on lerhem.dev."
      />

      <fieldset className="flex flex-wrap items-center gap-6">
        <legend className="text-sm font-medium text-foreground">
          Publication status
        </legend>
        <div className="flex items-center gap-2">
          <input
            type="radio"
            id={`${radioIdPrefix}-draft`}
            name="status"
            value="DRAFT"
            checked={status === "DRAFT"}
            onChange={() => setStatus("DRAFT")}
            className="size-4 accent-secondary"
          />
          <label
            htmlFor={`${radioIdPrefix}-draft`}
            className="cursor-pointer text-sm"
          >
            Draft (private)
          </label>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="radio"
            id={`${radioIdPrefix}-pub`}
            name="status"
            value="PUBLISHED"
            checked={status === "PUBLISHED"}
            onChange={() => setStatus("PUBLISHED")}
            className="size-4 accent-secondary"
          />
          <label
            htmlFor={`${radioIdPrefix}-pub`}
            className="cursor-pointer text-sm"
          >
            Published on lerhem.dev
          </label>
        </div>
      </fieldset>

      <div className="flex justify-end gap-3 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          <IconCheck size={16} stroke={2} aria-hidden="true" />
          <span>
            {pending ? "Saving…" : isEdit ? "Save Changes" : "Save Article"}
          </span>
        </Button>
      </div>
    </form>
  );
}

export default function JournalEditorModal({
  open,
  onClose,
  entry,
}: {
  open: boolean;
  onClose: () => void;
  entry: JournalEntryAdminOut | null;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss={false}
      title={entry ? `Edit: ${entry.title}` : "New Journal Entry"}
      description={
        entry
          ? "Update article copy and Markdown content. Saving revalidates lerhem.dev immediately."
          : "Author technical articles with Tiptap. URL slugs generate automatically from the title."
      }
      className="max-h-[90dvh] w-[min(60rem,calc(100vw-2rem))] overflow-y-auto"
    >
      {open && (
        <JournalEditorForm
          key={entry?.id ?? "new"}
          entry={entry}
          onClose={onClose}
        />
      )}
    </ModalDialog>
  );
}
