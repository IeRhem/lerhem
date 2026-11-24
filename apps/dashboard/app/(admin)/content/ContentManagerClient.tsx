"use client";

import { Marked } from "marked";
import { useActionState, useMemo, useState } from "react";
import type { CaseStudyAdminOut, JournalEntryAdminOut } from "@lerhem/api-client";
import {
  Badge,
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

export default function ContentManagerClient({
  caseStudies,
  journalEntries,
}: {
  caseStudies: CaseStudyAdminOut[];
  journalEntries: JournalEntryAdminOut[];
}) {
  const [csModalOpen, setCsModalOpen] = useState(false);
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [csMarkdown, setCsMarkdown] = useState("## Overview\n\nDescribe the architecture and production impact.");
  const [journalMarkdown, setJournalMarkdown] = useState("## Context\n\nWrite your technical notes here.");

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

  return (
    <div className="space-y-12">
      {/* Portfolio Case Studies */}
      <section aria-labelledby="case-studies-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="case-studies-heading"
              className="font-heading text-2xl font-bold text-foreground"
            >
              Selected Projects (Case Studies)
            </h2>
            <p className="text-sm text-muted-foreground">
              Public showcase items rendered on `lerhem.dev`. Drafts stay hidden.
            </p>
          </div>
          <Button variant="primary" onClick={() => setCsModalOpen(true)}>
            + New Case Study
          </Button>
        </div>

        {caseStudies.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">
            No case studies created yet. While empty, `Selected Projects` stays
            cleanly hidden on the public site.
          </Card>
        ) : (
          <ResponsiveTable
            caption="Portfolio case studies"
            headers={["Title", "Slug", "Category", "Status", "Action"]}
          >
            {caseStudies.map((cs) => (
              <tr key={cs.id}>
                <th scope="row" className="px-4 py-3.5 text-left font-medium text-foreground">
                  {cs.title}
                </th>
                <td data-label="Slug" className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                  /projects/{cs.slug}
                </td>
                <td data-label="Category" className="px-4 py-3.5 text-muted-foreground">
                  {cs.category}
                </td>
                <td data-label="Status" className="px-4 py-3.5">
                  <Badge
                    variant={cs.status === "PUBLISHED" ? "primary" : "muted"}
                  >
                    {cs.status}
                  </Badge>
                </td>
                <td data-label="Action" className="px-4 py-3.5">
                  <form action={toggleCaseStudyStatusAction}>
                    <input type="hidden" name="id" value={cs.id} />
                    <input
                      type="hidden"
                      name="next_status"
                      value={cs.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
                    />
                    <Button type="submit" variant="outline" size="sm">
                      {cs.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </Button>
                  </form>
                </td>
              </tr>
            ))}
          </ResponsiveTable>
        )}
      </section>

      {/* Journal Articles */}
      <section aria-labelledby="journal-cms-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="journal-cms-heading"
              className="font-heading text-2xl font-bold text-foreground"
            >
              Journal Articles
            </h2>
            <p className="text-sm text-muted-foreground">
              Markdown articles rendered with server-side Shiki code highlighting.
            </p>
          </div>
          <Button variant="secondary" onClick={() => setJournalModalOpen(true)}>
            + New Journal Entry
          </Button>
        </div>

        {journalEntries.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">
            No journal articles created yet.
          </Card>
        ) : (
          <ResponsiveTable
            caption="Journal articles"
            headers={["Title", "Slug", "Reading Time", "Status", "Action"]}
          >
            {journalEntries.map((entry) => (
              <tr key={entry.id}>
                <th scope="row" className="px-4 py-3.5 text-left font-medium text-foreground">
                  {entry.title}
                </th>
                <td data-label="Slug" className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                  /journal/{entry.slug}
                </td>
                <td data-label="Reading Time" className="px-4 py-3.5 text-muted-foreground">
                  {entry.reading_time_minutes} min
                </td>
                <td data-label="Status" className="px-4 py-3.5">
                  <Badge
                    variant={entry.status === "PUBLISHED" ? "primary" : "muted"}
                  >
                    {entry.status}
                  </Badge>
                </td>
                <td data-label="Action" className="px-4 py-3.5">
                  <form action={toggleJournalStatusAction}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input
                      type="hidden"
                      name="next_status"
                      value={
                        entry.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"
                      }
                    />
                    <Button type="submit" variant="outline" size="sm">
                      {entry.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </Button>
                  </form>
                </td>
              </tr>
            ))}
          </ResponsiveTable>
        )}
      </section>

      {/* Case Study Authoring Dialog */}
      <ModalDialog
        open={csModalOpen}
        onClose={() => setCsModalOpen(false)}
        title="New Case Study"
        description="Write in Markdown. Publishing triggers instant tag revalidation on lerhem.dev."
        className="w-[min(64rem,calc(100vw-2rem))]"
      >
        <form action={csAction} method="POST" className="space-y-5">
          {csState.message && (
            <p
              role="status"
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                csState.ok
                  ? "bg-primary/20 text-foreground"
                  : "bg-destructive/10 text-destructive"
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
            <Input name="category" label="Category" hint="e.g. Fintech" required />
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
            <Textarea
              name="body_markdown"
              label="Case study Markdown"
              rows={10}
              required
              value={csMarkdown}
              onChange={(e) => setCsMarkdown(e.currentTarget.value)}
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground">
                Live preview
              </span>
              <div
                className="min-h-60 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold"
                dangerouslySetInnerHTML={{ __html: csPreviewHtml }}
              />
            </div>
          </div>

          <fieldset className="flex items-center gap-6">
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
              <label htmlFor="cs-draft" className="text-sm">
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
              <label htmlFor="cs-pub" className="text-sm">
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
              {csPending ? "Saving…" : "Save Case Study"}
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
        className="w-[min(64rem,calc(100vw-2rem))]"
      >
        <form action={jAction} method="POST" className="space-y-5">
          {jState.message && (
            <p
              role="status"
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                jState.ok
                  ? "bg-primary/20 text-foreground"
                  : "bg-destructive/10 text-destructive"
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
            <Input name="excerpt" label="Short excerpt" required minLength={10} />
            <Input
              name="tags"
              label="Tags (comma-separated)"
              hint="Payments, Architecture, Django"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Textarea
              name="body_markdown"
              label="Article Markdown"
              rows={10}
              required
              value={journalMarkdown}
              onChange={(e) => setJournalMarkdown(e.currentTarget.value)}
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground">
                Live preview
              </span>
              <div
                className="min-h-60 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold"
                dangerouslySetInnerHTML={{ __html: journalPreviewHtml }}
              />
            </div>
          </div>

          <fieldset className="flex items-center gap-6">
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
              <label htmlFor="j-draft" className="text-sm">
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
              <label htmlFor="j-pub" className="text-sm">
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
              {jPending ? "Saving…" : "Save Article"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
