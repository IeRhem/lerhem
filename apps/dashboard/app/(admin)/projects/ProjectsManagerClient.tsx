"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBuilding,
  IconFilterOff,
  IconFolders,
  IconPlus,
  IconSearch,
  IconSend,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import type {
  AdminProjectOut,
  ClientOrganizationOut,
  InviteListOut,
} from "@lerhem/api-client";
import { Button, Card } from "@lerhem/ui";
import ClientsManagerModal from "./ClientsManagerModal";
import ProjectCard from "./ProjectCard";
import ProjectModals from "./ProjectModals";

export default function ProjectsManagerClient({
  clients,
  projects,
  initialInvitesPage,
  initialQuery = "",
}: {
  clients: ClientOrganizationOut[];
  projects: AdminProjectOut[];
  initialInvitesPage: InviteListOut;
  initialQuery?: string;
}) {
  const router = useRouter();
  const searchId = useId();
  const orgFilterId = useId();

  const [query, setQuery] = useState(initialQuery);
  const [selectedOrg, setSelectedOrg] = useState("ALL");
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [clientsManagerOpen, setClientsManagerOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (
        selectedOrg !== "ALL" &&
        String(project.organization_id) !== selectedOrg
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        project.name,
        project.organization_name,
        project.repo_full_name,
        project.summary,
        ...project.milestones.map((m) => m.title),
        ...project.tasks.map((t) => t.title),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [projects, query, selectedOrg]);

  const hasActiveFilters = query.trim().length > 0 || selectedOrg !== "ALL";

  function handleResetFilters() {
    setQuery("");
    setSelectedOrg("ALL");
    if (initialQuery) {
      router.replace("/projects");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            onClick={() => setProjectModalOpen(true)}
            disabled={clients.length === 0}
          >
            <IconPlus size={16} stroke={2} aria-hidden="true" />
            <span>New Project</span>
          </Button>
          <Button variant="outline" onClick={() => setClientModalOpen(true)}>
            <IconBuilding size={16} stroke={1.75} aria-hidden="true" />
            <span>New Client Org</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => setInviteModalOpen(true)}
            disabled={clients.length === 0}
          >
            <IconSend size={16} stroke={1.75} aria-hidden="true" />
            <span>Invite Client</span>
          </Button>
          {(clients.length > 0 || initialInvitesPage.total > 0) && (
            <Button
              variant="ghost"
              onClick={() => setClientsManagerOpen(true)}
            >
              <IconUsers size={16} stroke={1.75} aria-hidden="true" />
              <span>Clients &amp; Invites</span>
            </Button>
          )}
        </div>

        {projects.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-1.5 shadow-xs sm:flex-row sm:items-center">
            <div className="flex h-9 items-center gap-2 rounded-lg px-2.5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring sm:w-56">
              <IconSearch
                size={16}
                stroke={1.75}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <label htmlFor={searchId} className="visually-hidden">
                Filter projects
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                placeholder="Filter projects, tasks…"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    if (initialQuery) {
                      router.replace("/projects");
                    }
                  }}
                  aria-label="Clear project search"
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <IconX size={14} stroke={2} aria-hidden="true" />
                </button>
              )}
            </div>

            {clients.length > 1 && (
              <>
                <div
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-border sm:block"
                />
                <div className="flex items-center px-1">
                  <label htmlFor={orgFilterId} className="visually-hidden">
                    Filter by client organization
                  </label>
                  <select
                    id={orgFilterId}
                    value={selectedOrg}
                    onChange={(e) => setSelectedOrg(e.currentTarget.value)}
                    className="h-9 w-full rounded-lg bg-transparent px-2 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring sm:w-44"
                  >
                    <option value="ALL">All organizations</option>
                    {clients.map((org) => (
                      <option key={org.id} value={String(org.id)}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {clients.length === 0 ? (
        <Card className="space-y-4 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconUsers size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              No client organizations yet
            </p>
            <p className="max-w-prose">
              Create your first client organization to start tracking
              milestones, client-visible tasks, and portal invites.
            </p>
          </div>
          <div>
            <Button variant="primary" onClick={() => setClientModalOpen(true)}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>New Client Org</span>
            </Button>
          </div>
        </Card>
      ) : projects.length === 0 ? (
        <Card className="space-y-4 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconFolders size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">No projects yet</p>
            <p className="max-w-prose tabular-nums">
              You have {clients.length} client{" "}
              {clients.length === 1 ? "organization" : "organizations"}{" "}
              registered. Create a project to open an engagement workspace.
            </p>
          </div>
          <div>
            <Button variant="primary" onClick={() => setProjectModalOpen(true)}>
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>New Project</span>
            </Button>
          </div>
        </Card>
      ) : filteredProjects.length === 0 ? (
        <Card className="space-y-4 p-8 text-sm text-muted-foreground">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconFilterOff size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              No matching projects
              {query.trim() ? ` for “${query.trim()}”` : ""}
            </p>
            <p className="max-w-prose">
              Try searching by client name, project title, repository,
              milestone, or task.
            </p>
          </div>
          {hasActiveFilters && (
            <div>
              <Button variant="outline" onClick={handleResetFilters}>
                <IconFilterOff size={16} stroke={1.75} aria-hidden="true" />
                <span>Reset filters</span>
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-8">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}

      <ProjectModals
        clients={clients}
        clientModalOpen={clientModalOpen}
        onCloseClientModal={() => setClientModalOpen(false)}
        inviteModalOpen={inviteModalOpen}
        onCloseInviteModal={() => setInviteModalOpen(false)}
        projectModalOpen={projectModalOpen}
        onCloseProjectModal={() => setProjectModalOpen(false)}
      />
      <ClientsManagerModal
        open={clientsManagerOpen}
        onClose={() => setClientsManagerOpen(false)}
        clients={clients}
        initialInvitesPage={initialInvitesPage}
      />
    </div>
  );
}
