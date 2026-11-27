"use client";

import { useActionState, useId, useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconBrandGithub,
  IconCheck,
  IconCopy,
  IconLock,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSend,
  IconWorld,
} from "@tabler/icons-react";
import type { ClientOrganizationOut, GitHubRepoOut } from "@lerhem/api-client";
import { Button, Input, ModalDialog, Textarea } from "@lerhem/ui";
import {
  createClientOrgAction,
  createProjectAction,
  issueClientInviteAction,
  type ActionResult,
} from "@/app/actions/admin";
import { useGithubRepos } from "@/lib/useGithubRepos";

const initialResult: ActionResult = { ok: false };
const currencies = ["USD", "NGN", "EUR", "GBP", "USDC"] as const;

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toDisplayName(name: string): string {
  const spaced = name.replace(/[-_]+/g, " ").trim();
  if (!spaced) return name;
  const hasMixed = /[A-Z]/.test(spaced) && /[a-z]/.test(spaced);
  return hasMixed
    ? spaced
    : spaced.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export interface ProjectModalsProps {
  clients: ClientOrganizationOut[];
  clientModalOpen: boolean;
  onCloseClientModal: () => void;
  inviteModalOpen: boolean;
  onCloseInviteModal: () => void;
  projectModalOpen: boolean;
  onCloseProjectModal: () => void;
}

export default function ProjectModals({
  clients,
  clientModalOpen,
  onCloseClientModal,
  inviteModalOpen,
  onCloseInviteModal,
  projectModalOpen,
  onCloseProjectModal,
}: ProjectModalsProps) {
  const repoFilterId = useId();
  const [copied, setCopied] = useState(false);

  const github = useGithubRepos();
  const [repoPickerOpen, setRepoPickerOpen] = useState(false);
  const [repoFilter, setRepoFilter] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectSlug, setProjectSlug] = useState("");
  const [repoFullName, setRepoFullName] = useState("");
  const [projectSummary, setProjectSummary] = useState("");

  const [clientState, clientAction, clientPending] = useActionState(
    createClientOrgAction,
    initialResult,
  );
  const [inviteState, inviteAction, invitePending] = useActionState(
    issueClientInviteAction,
    initialResult,
  );
  const [projState, projAction, projPending] = useActionState(
    createProjectAction,
    initialResult,
  );

  const matchingRepos = useMemo(() => {
    const q = repoFilter.trim().toLowerCase();
    if (!q) return github.repos;
    return github.repos.filter((repo) =>
      [repo.full_name, repo.description, repo.language]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [github.repos, repoFilter]);

  function handleSelectRepo(repo: GitHubRepoOut) {
    setRepoFullName(repo.full_name);
    if (!projectName.trim()) {
      setProjectName(toDisplayName(repo.name));
    }
    if (!projectSlug.trim()) {
      setProjectSlug(toSlug(repo.name));
    }
    if (!projectSummary.trim() && repo.description) {
      setProjectSummary(repo.description);
    }
    setRepoPickerOpen(false);
  }

  async function handleCopyInvite(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* New Client Modal */}
      <ModalDialog
        open={clientModalOpen}
        onClose={onCloseClientModal}
        title="New Client Organization"
        description="Create a scoped client workspace with preferred billing currency."
      >
        <form action={clientAction} method="POST" className="space-y-5">
          {clientState.message && (
            <p
              role={clientState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                clientState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {clientState.message}
            </p>
          )}
          <Input name="name" label="Organization name" required />
          <Input
            name="slug"
            label="Organization slug"
            identifierField
            hint="e.g. koboflow"
            required
          />
          <Input
            type="email"
            name="billing_email"
            label="Billing email"
            autoComplete="email"
            identifierField
          />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Billing currency
            </legend>
            <div className="flex flex-wrap gap-3">
              {currencies.map((cur, idx) => (
                <div key={cur} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    id={`cur-${cur}`}
                    name="currency"
                    value={cur}
                    defaultChecked={idx === 0}
                    className="size-4 accent-secondary"
                  />
                  <label htmlFor={`cur-${cur}`} className="cursor-pointer text-sm">
                    {cur}
                  </label>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onCloseClientModal}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={clientPending}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>{clientPending ? "Creating…" : "Create Client"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Invite Client Magic-Link Modal */}
      <ModalDialog
        open={inviteModalOpen}
        onClose={onCloseInviteModal}
        title="Invite Client to Portal"
        description="Generates a 72-hour passwordless Magic Link scoped to their organization."
      >
        <form action={inviteAction} method="POST" className="space-y-5">
          {inviteState.message && (
            <div
              role={inviteState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`space-y-2 rounded-xl border p-4 text-sm ${
                inviteState.ok
                  ? "border-secondary/30 bg-secondary/10"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              <p className="font-medium text-foreground">
                {inviteState.message}
              </p>
              {inviteState.inviteUrl && (
                <div className="space-y-2">
                  <p className="break-all font-mono text-xs text-secondary">
                    {inviteState.inviteUrl}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyInvite(inviteState.inviteUrl!)}
                  >
                    {copied ? (
                      <>
                        <IconCheck size={14} stroke={2} aria-hidden="true" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <IconCopy size={14} stroke={1.75} aria-hidden="true" />
                        <span>Copy Magic Link</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
          <Input
            name="full_name"
            label="Client stakeholder name"
            autoComplete="name"
            required
          />
          <Input
            type="email"
            name="email"
            label="Client email"
            autoComplete="email"
            identifierField
            required
          />
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="invite-org-select"
              className="text-sm font-medium text-foreground"
            >
              Client organization
            </label>
            <select
              id="invite-org-select"
              name="organization_id"
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {clients.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.currency})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onCloseInviteModal}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={invitePending}>
              <IconSend size={16} stroke={1.75} aria-hidden="true" />
              <span>{invitePending ? "Sending…" : "Generate Magic Link"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* New Project Modal */}
      <ModalDialog
        open={projectModalOpen}
        onClose={onCloseProjectModal}
        title="Create Client Project"
        description="Operational project container for milestones, tasks, repos, and billing."
      >
        <form action={projAction} method="POST" className="space-y-5">
          {projState.message && (
            <p
              role={projState.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl p-3 text-sm font-medium ${
                projState.ok
                  ? "bg-primary/20 text-foreground"
                  : "border border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {projState.message}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="proj-org-select"
              className="text-sm font-medium text-foreground"
            >
              Client organization
            </label>
            <select
              id="proj-org-select"
              name="organization_id"
              required
              className="form-control rounded-xl border border-input bg-background px-4 py-3 text-foreground"
            >
              {clients.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          {/* GitHub Repo Picker */}
          <div className="space-y-2.5">
            <Input
              name="repo_full_name"
              label="GitHub repository (optional)"
              value={repoFullName}
              onChange={(e) => setRepoFullName(e.currentTarget.value)}
              identifierField
              hint="Type owner/repo or browse repositories from your GitHub account."
            />
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={repoPickerOpen}
                onClick={() => {
                  const next = !repoPickerOpen;
                  setRepoPickerOpen(next);
                  if (next) {
                    github.ensureLoaded();
                  }
                }}
              >
                <IconBrandGithub size={15} stroke={1.75} aria-hidden="true" />
                <span>
                  {repoPickerOpen ? "Hide GitHub list" : "Browse GitHub repos"}
                </span>
              </Button>
            </div>

            {repoPickerOpen && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/25 p-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 flex-1 items-center gap-2 rounded-lg border border-input bg-background px-2.5">
                    <IconSearch
                      size={14}
                      stroke={1.75}
                      className="shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <label htmlFor={repoFilterId} className="visually-hidden">
                      Filter GitHub repositories
                    </label>
                    <input
                      id={repoFilterId}
                      type="search"
                      value={repoFilter}
                      onChange={(e) => setRepoFilter(e.currentTarget.value)}
                      placeholder="Filter repositories…"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void github.reload()}
                    disabled={github.loading}
                    aria-label="Refresh GitHub repositories"
                  >
                    <IconRefresh size={14} stroke={1.75} aria-hidden="true" />
                  </Button>
                </div>

                {github.loading && !github.loaded ? (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    Fetching repositories from GitHub…
                  </p>
                ) : github.error ? (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <IconAlertTriangle
                      size={15}
                      stroke={1.75}
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{github.error}</span>
                  </div>
                ) : matchingRepos.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    No matching repositories found.
                  </p>
                ) : (
                  <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background">
                    {matchingRepos.map((repo) => (
                      <li key={repo.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectRepo(repo)}
                          className="flex w-full items-start justify-between gap-2 px-3 py-2 text-start text-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {repo.private ? (
                                <IconLock
                                  size={12}
                                  stroke={2}
                                  className="shrink-0 text-secondary"
                                  aria-hidden="true"
                                />
                              ) : (
                                <IconWorld
                                  size={12}
                                  stroke={2}
                                  className="shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate font-mono font-semibold text-foreground">
                                {repo.full_name}
                              </span>
                            </div>
                            {repo.description && (
                              <p className="mt-0.5 line-clamp-1 text-muted-foreground">
                                {repo.description}
                              </p>
                            )}
                          </div>
                          {repo.language && (
                            <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                              {repo.language}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <Input
            name="name"
            label="Project name"
            value={projectName}
            onChange={(e) => setProjectName(e.currentTarget.value)}
            required
          />
          <Input
            name="slug"
            label="Project slug"
            value={projectSlug}
            onChange={(e) => setProjectSlug(e.currentTarget.value)}
            identifierField
            hint="e.g. koboflow-core"
            required
          />
          <Textarea
            name="summary"
            label="Project scope summary"
            value={projectSummary}
            onChange={(e) => setProjectSummary(e.currentTarget.value)}
            rows={3}
          />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={onCloseProjectModal}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={projPending}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>{projPending ? "Creating…" : "Create Project"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
