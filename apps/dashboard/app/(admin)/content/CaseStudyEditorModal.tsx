"use client";

import { useActionState, useId, useState, useTransition } from "react";
import {
  IconBrandGithub,
  IconCheck,
  IconPencil,
  IconRefresh,
} from "@tabler/icons-react";
import type { CaseStudyAdminOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createCaseStudyAction,
  syncCaseStudyGithubAction,
  updateCaseStudyAction,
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

function CaseStudyEditorForm({
  caseStudy,
  onClose,
}: {
  caseStudy: CaseStudyAdminOut | null;
  onClose: () => void;
}) {
  const isEdit = caseStudy !== null;
  const radioIdPrefix = useId();
  const actionFn = isEdit ? updateCaseStudyAction : createCaseStudyAction;
  const [state, formAction, pending] = useActionState(actionFn, initialResult);

  const [title, setTitle] = useState(caseStudy?.title ?? "");
  const [slug, setSlug] = useState(caseStudy?.slug ?? "");
  const [autoSyncSlug, setAutoSyncSlug] = useState(
    !isEdit || caseStudy.status === "DRAFT",
  );
  const [showSlugEditor, setShowSlugEditor] = useState(false);

  const [category, setCategory] = useState(caseStudy?.category ?? "");
  const [summary, setSummary] = useState(caseStudy?.summary ?? "");
  const [techStack, setTechStack] = useState(
    caseStudy ? caseStudy.tech_stack.join(", ") : "",
  );
  const [liveUrl, setLiveUrl] = useState(caseStudy?.live_url ?? "");
  const [repoUrl, setRepoUrl] = useState(caseStudy?.repo_url ?? "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    caseStudy?.cover_image_url ?? "",
  );
  const [featuredOrder, setFeaturedOrder] = useState(
    String(caseStudy?.featured_order ?? 0),
  );
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    caseStudy?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
  );
  const [syncPending, startSyncTransition] = useTransition();
  const [syncState, setSyncState] = useState<{
    version: number;
    markdown?: string;
    message?: string;
    ok?: boolean;
  }>({ version: 0 });

  const initialMarkdown =
    syncState.markdown ??
    caseStudy?.body_markdown ??
    "## Overview\n\nDescribe the architecture, constraints, and production impact.";

  const canSyncGithub =
    isEdit && /github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/i.test(repoUrl);

  function handleSyncReadme() {
    if (!caseStudy) return;
    startSyncTransition(async () => {
      const res = await syncCaseStudyGithubAction(caseStudy.id);
      if (res.ok && res.bodyMarkdown) {
        if (!techStack.trim() && res.techStack && res.techStack.length > 0) {
          setTechStack(res.techStack.join(", "));
        }
        setSyncState((prev) => ({
          version: prev.version + 1,
          markdown: res.bodyMarkdown,
          message: res.message,
          ok: true,
        }));
      } else {
        setSyncState((prev) => ({
          ...prev,
          message: res.message ?? "Failed to sync README.",
          ok: false,
        }));
      }
    });
  }

  return (
    <form action={formAction} className="space-y-5">
      {isEdit && <input type="hidden" name="id" value={caseStudy.id} />}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Input
            name="title"
            label="Title"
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
        </div>
        <Input
          name="category"
          label="Category"
          hint="e.g. Fintech"
          required
          value={category}
          onChange={(e) => setCategory(e.currentTarget.value)}
        />
        <Input
          type="number"
          name="featured_order"
          label="Sort order"
          value={featuredOrder}
          onChange={(e) => setFeaturedOrder(e.currentTarget.value)}
        />
      </div>

      {/* Automatic URL Slug Preview */}
      <div className="space-y-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-medium text-muted-foreground">
              Public URL:
            </span>
            <code className="rounded-md bg-background px-2 py-0.5 font-mono text-foreground">
              /projects/{slug || "auto-generated-from-title"}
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
        name="summary"
        label="Card summary"
        rows={2}
        required
        minLength={10}
        hint="Shown on portfolio cards and case study headers."
        value={summary}
        onChange={(e) => setSummary(e.currentTarget.value)}
      />

      <CommaTagInput
        name="tech_stack"
        label="Tech stack"
        value={techStack}
        onChange={setTechStack}
        placeholder="Next.js, Django, PostgreSQL, Redis"
        hint="Separate each technology with a comma."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          type="url"
          name="live_url"
          label="Live URL"
          hint="Optional"
          value={liveUrl}
          onChange={(e) => setLiveUrl(e.currentTarget.value)}
        />
        <div className="space-y-2">
          <Input
            type="url"
            name="repo_url"
            label="Repository URL"
            hint="Optional"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.currentTarget.value)}
          />
          {canSyncGithub && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncPending}
                onClick={handleSyncReadme}
              >
                <IconBrandGithub size={14} stroke={1.75} aria-hidden="true" />
                <span>
                  {syncPending
                    ? "Syncing README…"
                    : "Re-sync README from GitHub"}
                </span>
              </Button>
              {syncState.message && (
                <span
                  role={syncState.ok ? "status" : "alert"}
                  className={`text-xs font-medium ${
                    syncState.ok ? "text-foreground" : "text-destructive"
                  }`}
                >
                  {syncState.message}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <TiptapMarkdownEditor
        key={`${caseStudy?.id ?? "new"}-v${syncState.version}`}
        name="body_markdown"
        label="Case study write-up"
        initialMarkdown={initialMarkdown}
        required
        placeholder="Document architecture decisions, benchmarks, and outcomes…"
        helperText="Use the formatting toolbar (including inline R2 image upload) or switch to Markdown to inspect raw syntax."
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
            {pending
              ? "Saving…"
              : isEdit
                ? "Save Changes"
                : "Create Case Study"}
          </span>
        </Button>
      </div>
    </form>
  );
}

export default function CaseStudyEditorModal({
  open,
  onClose,
  caseStudy,
}: {
  open: boolean;
  onClose: () => void;
  caseStudy: CaseStudyAdminOut | null;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss={false}
      title={caseStudy ? `Edit: ${caseStudy.title}` : "New Case Study"}
      description={
        caseStudy
          ? "Update project details and Markdown write-up. Saving revalidates lerhem.dev immediately."
          : "Write in rich text or Markdown. URL slugs generate automatically from the title."
      }
      className="max-h-[90dvh] w-[min(60rem,calc(100vw-2rem))] overflow-y-auto"
    >
      {open && (
        <CaseStudyEditorForm
          key={caseStudy?.id ?? "new"}
          caseStudy={caseStudy}
          onClose={onClose}
        />
      )}
    </ModalDialog>
  );
}
