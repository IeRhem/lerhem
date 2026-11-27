"use client";

import { useActionState, useId, useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconBrandGithub,
  IconCheck,
  IconDownload,
  IconLock,
  IconRefresh,
  IconSearch,
  IconStar,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { Button, ModalDialog } from "@lerhem/ui";
import {
  importCaseStudyFromGithubAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import type { UseGithubReposResult } from "@/lib/useGithubRepos";

const initialResult: ActionResult = { ok: false };
type VisibilityFilter = "ALL" | "PUBLIC" | "PRIVATE";

export default function GithubImportModal({
  open,
  onClose,
  github,
  existingRepoUrls = [],
  existingSlugs = [],
}: {
  open: boolean;
  onClose: () => void;
  github: UseGithubReposResult;
  existingRepoUrls?: string[];
  existingSlugs?: string[];
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState<VisibilityFilter>("ALL");

  const [importState, importAction] = useActionState(
    importCaseStudyFromGithubAction,
    initialResult,
  );

  const importedUrlSet = useMemo(
    () =>
      new Set(
        existingRepoUrls
          .map((u) => u.trim().replace(/\/+$/, "").toLowerCase())
          .filter(Boolean),
      ),
    [existingRepoUrls],
  );
  const importedSlugSet = useMemo(
    () => new Set(existingSlugs.map((s) => s.trim().toLowerCase())),
    [existingSlugs],
  );

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return github.repos.filter((repo) => {
      if (visibility === "PUBLIC" && repo.private) return false;
      if (visibility === "PRIVATE" && !repo.private) return false;
      if (!q) return true;
      const haystack = [
        repo.name,
        repo.full_name,
        repo.description,
        repo.language,
        ...repo.topics,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [github.repos, query, visibility]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Import Case Study from GitHub"
      description="Fetch public or private repositories and import their README into Case Studies as Drafts."
      className="w-[min(56rem,calc(100%-2rem))]"
    >
      <div className="space-y-4">
        {/* Connection Status & Refresh Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <IconBrandGithub size={16} stroke={1.75} aria-hidden="true" />
            <span className="font-medium text-foreground">
              github.com/{github.username}
            </span>
            {github.loaded && (
              <StatusBadge
                tone={github.authenticated ? "primary" : "neutral"}
                icon={
                  github.authenticated ? (
                    <IconLock size={12} stroke={2} aria-hidden="true" />
                  ) : (
                    <IconWorld size={12} stroke={2} aria-hidden="true" />
                  )
                }
              >
                {github.authenticated
                  ? "Public & Private enabled"
                  : "Public only (set GITHUB_TOKEN for private)"}
              </StatusBadge>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void github.reload()}
            disabled={github.loading}
          >
            <IconRefresh size={14} stroke={1.75} aria-hidden="true" />
            <span>{github.loading ? "Syncing…" : "Refresh"}</span>
          </Button>
        </div>

        {importState.message && (
          <div
            role={importState.ok ? "status" : "alert"}
            aria-live="polite"
            className={`rounded-xl p-3 text-sm font-medium ${
              importState.ok
                ? "bg-primary/20 text-foreground"
                : "border border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            <p>{importState.message}</p>
            {importState.ok && (
              <p className="mt-1 text-xs font-normal text-muted-foreground">
                Close this dialog and click <strong>Edit</strong> on the row in
                Case Studies to refine its details and README in Tiptap before
                publishing.
              </p>
            )}
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter repositories by visibility"
            className="inline-flex w-fit gap-1 rounded-xl border border-border bg-background p-1"
          >
            {(
              [
                { id: "ALL", label: "All" },
                { id: "PUBLIC", label: "Public" },
                { id: "PRIVATE", label: "Private" },
              ] as const
            ).map((opt) => {
              const active = visibility === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setVisibility(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    active
                      ? "bg-foreground font-semibold text-background"
                      : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex h-10 items-center gap-2 rounded-xl border border-input bg-background px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:w-64">
            <IconSearch
              size={15}
              stroke={1.75}
              className="shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor={searchId} className="visually-hidden">
              Search GitHub repositories
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder="Search repos, stack…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear repository search"
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <IconX size={14} stroke={2} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Repository List */}
        {github.loading && !github.loaded ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Fetching GitHub repositories"
            className="space-y-2.5"
          >
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl border border-border bg-muted/40"
              />
            ))}
          </div>
        ) : github.error ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <div className="flex items-start gap-2.5">
              <IconAlertTriangle
                size={18}
                stroke={1.75}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>{github.error}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void github.reload()}
            >
              <IconRefresh size={14} stroke={1.75} aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : filteredRepos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {github.repos.length === 0
              ? "No repositories returned from GitHub."
              : "No repositories match your current filter."}
          </div>
        ) : (
          <ul className="max-h-[25rem] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-background">
            {filteredRepos.map((repo) => {
              const normalizedSlug = repo.name
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
              const isImported =
                repo.already_imported_as_case_study ||
                importedUrlSet.has(
                  repo.html_url.trim().replace(/\/+$/, "").toLowerCase(),
                ) ||
                importedSlugSet.has(normalizedSlug);

              return (
                <li
                  key={repo.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-heading text-base font-bold text-foreground break-words">
                        {repo.name}
                      </p>
                      <StatusBadge
                        tone={repo.private ? "secondary" : "outline"}
                        icon={
                          repo.private ? (
                            <IconLock size={12} stroke={2} aria-hidden="true" />
                          ) : (
                            <IconWorld
                              size={12}
                              stroke={2}
                              aria-hidden="true"
                            />
                          )
                        }
                      >
                        {repo.private ? "Private" : "Public"}
                      </StatusBadge>
                      {repo.language && (
                        <StatusBadge tone="neutral">{repo.language}</StatusBadge>
                      )}
                      {isImported && (
                        <StatusBadge
                          tone="primary"
                          icon={
                            <IconCheck
                              size={12}
                              stroke={2}
                              aria-hidden="true"
                            />
                          }
                        >
                          Imported
                        </StatusBadge>
                      )}
                      {repo.stargazers_count > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <IconStar
                            size={13}
                            stroke={1.75}
                            aria-hidden="true"
                          />
                          <span>{repo.stargazers_count}</span>
                        </span>
                      )}
                    </div>

                    <p className="font-mono text-xs text-muted-foreground break-all">
                      {repo.full_name}
                    </p>

                    {repo.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground break-words">
                        {repo.description}
                      </p>
                    )}
                  </div>

                  <form action={importAction} className="shrink-0">
                    <input
                      type="hidden"
                      name="repo_full_name"
                      value={repo.full_name}
                    />
                    <input type="hidden" name="status" value="DRAFT" />
                    <SubmitButton
                      variant={isImported ? "outline" : "secondary"}
                      size="sm"
                      pendingLabel="Importing…"
                      aria-label={`Import ${repo.full_name} as draft case study`}
                    >
                      <IconDownload
                        size={14}
                        stroke={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {isImported ? "Import copy" : "Import as Draft"}
                      </span>
                    </SubmitButton>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ModalDialog>
  );
}
