"use client";

import { useId, useRef, useState, useTransition } from "react";
import {
  IconAlertTriangle,
  IconArticle,
  IconBrandGithub,
  IconBrandWhatsapp,
  IconBriefcase,
  IconClock,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconMessageStar,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import type {
  CaseStudyAdminOut,
  JournalEntryAdminOut,
  SiteSettingsOut,
  TestimonialAdminOut,
} from "@lerhem/api-client";
import { Button, Card, ModalDialog, ResponsiveTable } from "@lerhem/ui";
import {
  deleteCaseStudyAction,
  deleteJournalEntryAction,
  toggleCaseStudyStatusAction,
  toggleJournalStatusAction,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import { useGithubRepos } from "@/lib/useGithubRepos";
import CaseStudyEditorModal from "./CaseStudyEditorModal";
import GithubImportModal from "./GithubImportModal";
import JournalEditorModal from "./JournalEditorModal";
import SettingsFormClient from "./SettingsFormClient";
import TestimonialsTabPanel from "./TestimonialsTabPanel";

export type ContentTab =
  | "case-studies"
  | "journal"
  | "testimonials"
  | "contact";
const TAB_ORDER: readonly ContentTab[] = [
  "case-studies",
  "journal",
  "testimonials",
  "contact",
];

type DeleteTarget = {
  kind: "case-study" | "journal";
  id: string;
  title: string;
};

export default function ContentManagerClient({
  caseStudies,
  journalEntries,
  testimonials,
  settings,
  initialTab = "case-studies",
}: {
  caseStudies: CaseStudyAdminOut[];
  journalEntries: JournalEntryAdminOut[];
  testimonials: TestimonialAdminOut[];
  settings: SiteSettingsOut;
  initialTab?: ContentTab;
}) {
  const baseId = useId();
  const csTabId = `${baseId}-tab-cs`;
  const journalTabId = `${baseId}-tab-journal`;
  const testimonialsTabId = `${baseId}-tab-testimonials`;
  const contactTabId = `${baseId}-tab-contact`;
  const csPanelId = `${baseId}-panel-cs`;
  const journalPanelId = `${baseId}-panel-journal`;
  const testimonialsPanelId = `${baseId}-panel-testimonials`;
  const contactPanelId = `${baseId}-panel-contact`;

  const csTabRef = useRef<HTMLButtonElement>(null);
  const journalTabRef = useRef<HTMLButtonElement>(null);
  const testimonialsTabRef = useRef<HTMLButtonElement>(null);
  const contactTabRef = useRef<HTMLButtonElement>(null);

  const github = useGithubRepos();
  const [activeTab, setActiveTab] = useState<ContentTab>(initialTab);
  const [githubModalOpen, setGithubModalOpen] = useState(false);

  const [csEditorOpen, setCsEditorOpen] = useState(false);
  const [editingCaseStudy, setEditingCaseStudy] =
    useState<CaseStudyAdminOut | null>(null);

  const [journalEditorOpen, setJournalEditorOpen] = useState(false);
  const [editingJournal, setEditingJournal] =
    useState<JournalEntryAdminOut | null>(null);

  const [testimonialEditor, setTestimonialEditor] = useState<{
    open: boolean;
    editing: TestimonialAdminOut | null;
    sessionId: number;
  }>({ open: false, editing: null, sessionId: 0 });

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [bannerMessage, setBannerMessage] = useState("");
  const [deletePending, startDeleteTransition] = useTransition();

  function openNewCaseStudy() {
    setEditingCaseStudy(null);
    setCsEditorOpen(true);
  }

  function openEditCaseStudy(cs: CaseStudyAdminOut) {
    setEditingCaseStudy(cs);
    setCsEditorOpen(true);
  }

  function openNewJournal() {
    setEditingJournal(null);
    setJournalEditorOpen(true);
  }

  function openEditJournal(entry: JournalEntryAdminOut) {
    setEditingJournal(entry);
    setJournalEditorOpen(true);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteError("");

    startDeleteTransition(async () => {
      const formData = new FormData();
      formData.set("id", target.id);
      formData.set("title", target.title);

      const actionFn =
        target.kind === "case-study"
          ? deleteCaseStudyAction
          : deleteJournalEntryAction;
      const result = await actionFn({ ok: false }, formData);

      if (result.ok) {
        setDeleteTarget(null);
        setBannerMessage(result.message ?? `Deleted "${target.title}".`);
      } else {
        setDeleteError(result.message ?? "Failed to delete item.");
      }
    });
  }

  function focusTab(next: ContentTab) {
    setActiveTab(next);
    if (next === "case-studies") {
      csTabRef.current?.focus();
    } else if (next === "journal") {
      journalTabRef.current?.focus();
    } else if (next === "testimonials") {
      testimonialsTabRef.current?.focus();
    } else {
      contactTabRef.current?.focus();
    }
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const idx = TAB_ORDER.indexOf(activeTab);
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        focusTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
        break;
      case "ArrowLeft":
        event.preventDefault();
        focusTab(TAB_ORDER[(idx + TAB_ORDER.length - 1) % TAB_ORDER.length]);
        break;
      case "Home":
        event.preventDefault();
        focusTab("case-studies");
        break;
      case "End":
        event.preventDefault();
        focusTab("contact");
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
          className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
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

          <button
            ref={testimonialsTabRef}
            id={testimonialsTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "testimonials"}
            aria-controls={testimonialsPanelId}
            tabIndex={activeTab === "testimonials" ? 0 : -1}
            onClick={() => setActiveTab("testimonials")}
            onKeyDown={handleTabKeyDown}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              activeTab === "testimonials"
                ? "bg-foreground font-semibold text-background shadow-xs"
                : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            }`}
          >
            <IconMessageStar size={16} stroke={1.75} aria-hidden="true" />
            <span>Testimonials</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                activeTab === "testimonials"
                  ? "bg-background/15 text-background"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {testimonials.length}
            </span>
          </button>

          <button
            ref={contactTabRef}
            id={contactTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "contact"}
            aria-controls={contactPanelId}
            tabIndex={activeTab === "contact" ? 0 : -1}
            onClick={() => setActiveTab("contact")}
            onKeyDown={handleTabKeyDown}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              activeTab === "contact"
                ? "bg-foreground font-semibold text-background shadow-xs"
                : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            }`}
          >
            <IconBrandWhatsapp size={16} stroke={1.75} aria-hidden="true" />
            <span>Contact &amp; WhatsApp</span>
          </button>
        </div>

        {activeTab !== "contact" && (
          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === "case-studies" && (
              <Button
                variant="outline"
                onClick={() => {
                  github.ensureLoaded();
                  setGithubModalOpen(true);
                }}
              >
                <IconBrandGithub size={16} stroke={1.75} aria-hidden="true" />
                <span>Import from GitHub</span>
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => {
                if (activeTab === "case-studies") {
                  openNewCaseStudy();
                } else if (activeTab === "journal") {
                  openNewJournal();
                } else {
                  setTestimonialEditor((prev) => ({
                    open: true,
                    editing: null,
                    sessionId: prev.sessionId + 1,
                  }));
                }
              }}
            >
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>
                {activeTab === "case-studies"
                  ? "New Case Study"
                  : activeTab === "journal"
                    ? "New Journal Entry"
                    : "New Testimonial"}
              </span>
            </Button>
          </div>
        )}
      </div>

      {bannerMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl bg-primary/20 px-4 py-3 text-sm font-medium text-foreground"
        >
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage("")}
            className="rounded-md px-2 py-1 text-xs font-semibold text-foreground/80 hover:bg-background/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Dismiss
          </button>
        </div>
      )}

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
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary" onClick={openNewCaseStudy}>
                <IconPlus size={16} stroke={2} aria-hidden="true" />
                <span>New Case Study</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  github.ensureLoaded();
                  setGithubModalOpen(true);
                }}
              >
                <IconBrandGithub size={16} stroke={1.75} aria-hidden="true" />
                <span>Import from GitHub</span>
              </Button>
            </div>
          </Card>
        ) : (
          <ResponsiveTable
            caption="Portfolio case studies"
            headers={["Title", "Slug", "Category", "Status", "Actions"]}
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
                  <td data-label="Actions" className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditCaseStudy(cs)}
                        aria-label={`Edit case study "${cs.title}"`}
                      >
                        <IconPencil
                          size={14}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </Button>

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

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget({
                            kind: "case-study",
                            id: cs.id,
                            title: cs.title,
                          });
                        }}
                        aria-label={`Delete case study "${cs.title}"`}
                      >
                        <IconTrash
                          size={14}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span className="sr-only sm:not-sr-only">Delete</span>
                      </Button>
                    </div>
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
                Draft technical notes with Tiptap and server-side Shiki code
                highlighting on lerhem.dev.
              </p>
            </div>
            <div>
              <Button variant="primary" onClick={openNewJournal}>
                <IconPlus size={16} stroke={2} aria-hidden="true" />
                <span>New Journal Entry</span>
              </Button>
            </div>
          </Card>
        ) : (
          <ResponsiveTable
            caption="Journal articles"
            headers={["Title", "Slug", "Reading Time", "Status", "Actions"]}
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
                  <td data-label="Actions" className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditJournal(entry)}
                        aria-label={`Edit journal article "${entry.title}"`}
                      >
                        <IconPencil
                          size={14}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </Button>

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

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget({
                            kind: "journal",
                            id: entry.id,
                            title: entry.title,
                          });
                        }}
                        aria-label={`Delete journal article "${entry.title}"`}
                      >
                        <IconTrash
                          size={14}
                          stroke={1.75}
                          aria-hidden="true"
                        />
                        <span className="sr-only sm:not-sr-only">Delete</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </ResponsiveTable>
        )}
      </section>

      {/* Testimonials Tab Panel */}
      <section
        id={testimonialsPanelId}
        role="tabpanel"
        aria-labelledby={testimonialsTabId}
        hidden={activeTab !== "testimonials"}
        className="space-y-4"
      >
        <TestimonialsTabPanel
          testimonials={testimonials}
          editorOpen={testimonialEditor.open}
          editing={testimonialEditor.editing}
          editorSession={testimonialEditor.sessionId}
          onOpenNew={() =>
            setTestimonialEditor((prev) => ({
              open: true,
              editing: null,
              sessionId: prev.sessionId + 1,
            }))
          }
          onOpenEdit={(item) =>
            setTestimonialEditor((prev) => ({
              open: true,
              editing: item,
              sessionId: prev.sessionId + 1,
            }))
          }
          onCloseEditor={(session) =>
            setTestimonialEditor((prev) =>
              session !== undefined && prev.sessionId !== session
                ? prev
                : { ...prev, open: false },
            )
          }
          onBanner={setBannerMessage}
        />
      </section>

      {/* Contact & WhatsApp Settings Tab Panel */}
      <section
        id={contactPanelId}
        role="tabpanel"
        aria-labelledby={contactTabId}
        hidden={activeTab !== "contact"}
      >
        <SettingsFormClient settings={settings} />
      </section>

      {/* GitHub Repository Import Modal */}
      <GithubImportModal
        open={githubModalOpen}
        onClose={() => setGithubModalOpen(false)}
        github={github}
        existingRepoUrls={caseStudies.map((cs) => cs.repo_url)}
        existingSlugs={caseStudies.map((cs) => cs.slug)}
      />

      {/* Case Study Tiptap Create / Edit Modal */}
      <CaseStudyEditorModal
        open={csEditorOpen}
        onClose={() => setCsEditorOpen(false)}
        caseStudy={editingCaseStudy}
      />

      {/* Journal Tiptap Create / Edit Modal */}
      <JournalEditorModal
        open={journalEditorOpen}
        onClose={() => setJournalEditorOpen(false)}
        entry={editingJournal}
      />

      {/* Delete Confirmation Dialog */}
      <ModalDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deletePending) {
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
        title={
          deleteTarget?.kind === "case-study"
            ? "Delete Case Study?"
            : "Delete Journal Article?"
        }
        description="This permanently removes the entry from your database and triggers cache revalidation."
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
                You are about to delete{" "}
                <strong className="font-semibold">{deleteTarget.title}</strong>.
                This action cannot be undone.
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
                onClick={confirmDelete}
              >
                <IconTrash size={15} stroke={1.75} aria-hidden="true" />
                <span>{deletePending ? "Deleting…" : "Confirm Delete"}</span>
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
