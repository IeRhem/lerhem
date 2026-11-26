"use client";

import { Marked } from "marked";
import { useActionState, useId, useMemo, useRef, useState } from "react";
import {
  IconArticle,
  IconBriefcase,
  IconCheck,
  IconClock,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconMarkdown,
  IconPlus,
} from "@tabler/icons-react";
import type {
  CaseStudyAdminOut,
  JournalEntryAdminOut,
} from "@lerhem/api-client";
import {
  Button,
  Card,
  Input,
  ModalDialog,
  ResponsiveTable,
  Textarea,
} from "@lerhem/ui";
import {
  createCaseStudyAction,
  createJournalEntryAction,
  toggleCaseStudyStatusAction,
  toggleJournalStatusAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const previewMarked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    html(token) {
      return escapeHtml(token.text);
    },
  },
});

const initialResult: ActionResult = { ok: false };
type ContentTab = "case-studies" | "journal";

export default function ContentManagerClient({
  caseStudies,
  journalEntries,
}: {
  caseStudies: CaseStudyAdminOut[];
  journalEntries: JournalEntryAdminOut[];
}) {
  const baseId = useId();
  const csTabId = `${baseId}-tab-cs`;
  const journalTabId = `${baseId}-tab-journal`;
  const csPanelId = `${baseId}-panel-cs`;
  const journalPanelId = `${baseId}-panel-journal`;

  const csTabRef = useRef<HTMLButtonElement>(null);
  const journalTabRef = useRef<HTMLButtonElement>(null);

  const [activeTab, setActiveTab] = useState<ContentTab>("case-studies");
  const [csModalOpen, setCsModalOpen] = useState(false);
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [csMarkdown, setCsMarkdown] = useState(
    "## Overview\n\nDescribe the architecture and production impact.",
  );
  const [journalMarkdown, setJournalMarkdown] = useState(
    "## Context\n\nWrite your technical notes here.",
  );

  const [csState, csAction, csPending] = useActionState(
    createCaseStudyAction,
    initialResult,
  );
  const [jState, jAction, jPending] = useActionState(
    createJournalEntryAction,
    initialResult,
  );

  const csPreviewHtml = useMemo(
    () => String(previewMarked.parse(csMarkdown)),
    [csMarkdown],
  );
  const journalPreviewHtml = useMemo(
    () => String(previewMarked.parse(journalMarkdown)),
    [journalMarkdown],
  );

  function focusTab(next: ContentTab) {
    setActiveTab(next);
    if (next === "case-studies") {
      csTabRef.current?.focus();
    } else {
      journalTabRef.current?.focus();
    }
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowLeft":
        event.preventDefault();
        focusTab(activeTab === "case-studies" ? "journal" : "case-studies");
        break;
      case "Home":
        event.preventDefault();
        focusTab("case-studies");
        break;
      case "End":
        event.preventDefault();
        focusTab("journal");
        break;
    }
  }

  return (
    <div className="space-y-6">
      {/* Studio Toolbar: Tablist + Single Context Primary CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Content collections"
          className="inline-flex w-fit gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
        >
          <button
            ref={csTabRef}
            id={csTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "case-studies"}
            aria-controls={csPanelId}
            tabIndex={activeTab === "case-studies" ? 0 : -1}
            onClick={() => setActiveTab("case-studies")}
            onKeyDown={handleTabKeyDown}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              activeTab === "case-studies"
                ? "bg-foreground font-semibold text-background shadow-xs"
                : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            }`}
          >
            <IconBriefcase size={16} stroke={1.75} aria-hidden="true" />
            <span>Case Studies</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                activeTab === "case-studies"
                  ? "bg-background/15 text-background"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {caseStudies.length}
            </span>
          </button>

          <button
            ref={journalTabRef}
            id={journalTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "journal"}
            aria-controls={journalPanelId}
            tabIndex={activeTab === "journal" ? 0 : -1}
            onClick={() => setActiveTab("journal")}
            onKeyDown={handleTabKeyDown}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              activeTab === "journal"
                ? "bg-foreground font-semibold text-background shadow-xs"
                : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            }`}
          >
            <IconArticle size={16} stroke={1.75} aria-hidden="true" />
            <span>Journal Articles</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                activeTab === "journal"
                  ? "bg-background/15 text-background"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {journalEntries.length}
            </span>
          </button>
        </div>

        <Button
          variant="primary"
          onClick={() =>
            activeTab === "case-studies"
              ? setCsModalOpen(true)
              : setJournalModalOpen(true)
          }
        >
          <IconPlus size={16} stroke={2} aria-hidden="true" />
          <span>
            {activeTab === "case-studies"
              ? "New Case Study"
              : "New Journal Entry"}
          </span>
        </Button>
      </div>

      {/* Case Studies Tab Panel */}
      <section
        id={csPanelId}
        role="tabpanel"
        aria-labelledby={csTabId}
        hidden={activeTab !== "case-studies"}
        className="space-y-4"
      >
        {caseStudies.length === 0 ? (
          <Card className="space-y-4 p-8 text-sm text-muted-foreground">
            <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
              <IconBriefcase size={18} stroke={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-medium text-foreground">No case studies yet</p>
              <p className="max-w-prose">
                While empty, Selected Projects stays cleanly hidden on
                lerhem.dev. Drafts remain private until published.
              </p>
            </div>
            <div>
              <Button variant="primary" onClick={() => setCsModalOpen(true)}>
                <IconPlus size={16} stroke={2} aria-hidden="true" />
                <span>New Case Study</span>
              </Button>
            </div>
          </Card>
        ) : (
          <ResponsiveTable
            caption="Portfolio case studies"
            headers={["Title", "Slug", "Category", "Status", "Action"]}
          >
            {caseStudies.map((cs) => {
              const isPublished = cs.status === "PUBLISHED";
              return (
                <tr key={cs.id}>
                  <th
                    scope="row"
                    className="px-4 py-3.5 text-start font-medium text-foreground break-words"
                  >
                    {cs.title}
                  </th>
                  <td
                    data-label="Slug"
                    className="px-4 py-3.5 font-mono text-xs text-muted-foreground break-all"
                  >
                    {isPublished ? (
                      <a
                        href={`https://lerhem.dev/projects/${cs.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>/projects/{cs.slug}</span>
                        <IconExternalLink
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <span>/projects/{cs.slug}</span>
                    )}
                  </td>
                  <td
                    data-label="Category"
                    className="px-4 py-3.5 text-muted-foreground"
                  >
                    {cs.category}
                  </td>
                  <td data-label="Status" className="px-4 py-3.5">
                    <StatusBadge status={cs.status} />
                  </td>
                  <td data-label="Action" className="px-4 py-3.5">
                    <form action={toggleCaseStudyStatusAction}>
                      <input type="hidden" name="id" value={cs.id} />
                      <input
                        type="hidden"
                        name="next_status"
                        value={isPublished ? "DRAFT" : "PUBLISHED"}
                      />
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel={
                          isPublished ? "Unpublishing…" : "Publishing…"
                        }
                        aria-label={`${isPublished ? "Unpublish" : "Publish"} case study "${cs.title}"`}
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
                  </td>
                </tr>
              );
            })}
          </ResponsiveTable>
        )}
      </section>

      {/* Journal Articles Tab Panel */}
      <section
        id={journalPanelId}
        role="tabpanel"
        aria-labelledby={journalTabId}
        hidden={activeTab !== "journal"}
        className="space-y-4"
      >
        {journalEntries.length === 0 ? (
          <Card className="space-y-4 p-8 text-sm text-muted-foreground">
            <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
              <IconArticle size={18} stroke={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                No journal articles yet
              </p>
              <p className="max-w-prose">
                Draft technical notes in Markdown with server-side Shiki code
                highlighting on lerhem.dev.
              </p>
            </div>
            <div>
              <Button
                variant="primary"
                onClick={() => setJournalModalOpen(true)}
              >
                <IconPlus size={16} stroke={2} aria-hidden="true" />
                <span>New Journal Entry</span>
              </Button>
            </div>
          </Card>
        ) : (
          <ResponsiveTable
            caption="Journal articles"
            headers={["Title", "Slug", "Reading Time", "Status", "Action"]}
          >
            {journalEntries.map((entry) => {
              const isPublished = entry.status === "PUBLISHED";
              return (
                <tr key={entry.id}>
                  <th
                    scope="row"
                    className="px-4 py-3.5 text-start font-medium text-foreground break-words"
                  >
                    {entry.title}
                  </th>
                  <td
                    data-label="Slug"
                    className="px-4 py-3.5 font-mono text-xs text-muted-foreground break-all"
                  >
                    {isPublished ? (
                      <a
                        href={`https://lerhem.dev/journal/${entry.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>/journal/{entry.slug}</span>
                        <IconExternalLink
                          size={13}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <span>/journal/{entry.slug}</span>
                    )}
                  </td>
                  <td
                    data-label="Reading Time"
                    className="px-4 py-3.5 text-muted-foreground tabular-nums"
                  >
                    <span className="inline-flex items-center gap-1">
                      <IconClock
                        size={14}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                      <span>{entry.reading_time_minutes} min</span>
                    </span>
                  </td>
                  <td data-label="Status" className="px-4 py-3.5">
                    <StatusBadge status={entry.status} />
                  </td>
                  <td data-label="Action" className="px-4 py-3.5">
                    <form action={toggleJournalStatusAction}>
                      <input type="hidden" name="id" value={entry.id} />
                      <input
                        type="hidden"
                        name="next_status"
                        value={isPublished ? "DRAFT" : "PUBLISHED"}
                      />
                      <SubmitButton
                        variant="outline"
                        size="sm"
                        pendingLabel={
                          isPublished ? "Unpublishing…" : "Publishing…"
                        }
                        aria-label={`${isPublished ? "Unpublish" : "Publish"} journal article "${entry.title}"`}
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
                  </td>
                </tr>
              );
            })}
          </ResponsiveTable>
        )}
      </section>

      {/* Case Study Authoring Dialog */}
      <ModalDialog
        open={csModalOpen}
        onClose={() => setCsModalOpen(false)}
        title="New Case Study"
        description="Write in Markdown. Publishing triggers instant tag revalidation on lerhem.dev."
        className="w-[min(64rem,calc(100%-2rem))]"
      >
        <form action={csAction} method="POST" className="space-y-5">
          {csState.message && (
            <p
              role={csState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                csState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {csState.message}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input name="title" label="Title" required />
            <Input
              name="slug"
              label="URL slug"
              identifierField
              hint="e.g. settlement-engine"
              required
            />
            <Input
              name="category"
              label="Category"
              hint="e.g. Fintech"
              required
            />
          </div>
          <Input
            name="summary"
            label="One-sentence card summary"
            required
            minLength={10}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              name="tech_stack"
              label="Tech stack (comma-separated)"
              hint="Next.js, Django, PostgreSQL"
            />
            <Input type="url" name="live_url" label="Live URL (optional)" />
            <Input type="url" name="repo_url" label="Repo URL (optional)" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <IconMarkdown size={15} stroke={1.75} aria-hidden="true" />
                <span>Source</span>
              </div>
              <Textarea
                name="body_markdown"
                label="Case study Markdown"
                rows={10}
                required
                value={csMarkdown}
                onChange={(e) => setCsMarkdown(e.currentTarget.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <IconEye size={15} stroke={1.75} aria-hidden="true" />
                <span>Live preview</span>
              </span>
              <div
                className="min-h-60 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed break-words [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold"
                dangerouslySetInnerHTML={{ __html: csPreviewHtml }}
              />
            </div>
          </div>

          <fieldset className="flex flex-wrap items-center gap-6">
            <legend className="text-sm font-medium text-foreground">
              Initial status
            </legend>
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="cs-draft"
                name="status"
                value="DRAFT"
                defaultChecked
                className="size-4 accent-secondary"
              />
              <label htmlFor="cs-draft" className="cursor-pointer text-sm">
                Save as Draft
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="cs-pub"
                name="status"
                value="PUBLISHED"
                className="size-4 accent-secondary"
              />
              <label htmlFor="cs-pub" className="cursor-pointer text-sm">
                Publish immediately
              </label>
            </div>
          </fieldset>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCsModalOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={csPending}>
              <IconCheck size={16} stroke={2} aria-hidden="true" />
              <span>{csPending ? "Saving…" : "Save Case Study"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Journal Authoring Dialog */}
      <ModalDialog
        open={journalModalOpen}
        onClose={() => setJournalModalOpen(false)}
        title="New Journal Entry"
        description="Author technical articles in Markdown with live preview."
        className="w-[min(64rem,calc(100%-2rem))]"
      >
        <form action={jAction} method="POST" className="space-y-5">
          {jState.message && (
            <p
              role={jState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                jState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {jState.message}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input name="title" label="Article title" required />
            <Input
              name="slug"
              label="URL slug"
              identifierField
              hint="e.g. webhook-idempotency"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              name="excerpt"
              label="Short excerpt"
              required
              minLength={10}
            />
            <Input
              name="tags"
              label="Tags (comma-separated)"
              hint="Payments, Architecture, Django"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <IconMarkdown size={15} stroke={1.75} aria-hidden="true" />
                <span>Source</span>
              </div>
              <Textarea
                name="body_markdown"
                label="Article Markdown"
                rows={10}
                required
                value={journalMarkdown}
                onChange={(e) => setJournalMarkdown(e.currentTarget.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <IconEye size={15} stroke={1.75} aria-hidden="true" />
                <span>Live preview</span>
              </span>
              <div
                className="min-h-60 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed break-words [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold"
                dangerouslySetInnerHTML={{ __html: journalPreviewHtml }}
              />
            </div>
          </div>

          <fieldset className="flex flex-wrap items-center gap-6">
            <legend className="text-sm font-medium text-foreground">
              Initial status
            </legend>
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="j-draft"
                name="status"
                value="DRAFT"
                defaultChecked
                className="size-4 accent-secondary"
              />
              <label htmlFor="j-draft" className="cursor-pointer text-sm">
                Save as Draft
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="j-pub"
                name="status"
                value="PUBLISHED"
                className="size-4 accent-secondary"
              />
              <label htmlFor="j-pub" className="cursor-pointer text-sm">
                Publish immediately
              </label>
            </div>
          </fieldset>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setJournalModalOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={jPending}>
              <IconCheck size={16} stroke={2} aria-hidden="true" />
              <span>{jPending ? "Saving…" : "Save Article"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
