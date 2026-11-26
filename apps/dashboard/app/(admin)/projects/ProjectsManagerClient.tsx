"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  AdminProjectOut,
  ClientOrganizationOut,
} from "@lerhem/api-client";
import { Button, Card } from "@lerhem/ui";
import ProjectCard from "./ProjectCard";
import ProjectModals from "./ProjectModals";

export default function ProjectsManagerClient({
  clients,
  projects,
  initialQuery = "",
}: {
  clients: ClientOrganizationOut[];
  projects: AdminProjectOut[];
  initialQuery?: string;
}) {
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const filteredProjects = useMemo(() => {
    const q = initialQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) => {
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
  }, [projects, initialQuery]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Button
            variant="primary"
            onClick={() => setProjectModalOpen(true)}
            disabled={clients.length === 0}
          >
            + New Project
          </Button>
          <Button variant="outline" onClick={() => setClientModalOpen(true)}>
            + New Client Org
          </Button>
          <Button
            variant="outline"
            onClick={() => setInviteModalOpen(true)}
            disabled={clients.length === 0}
          >
            Invite Client
          </Button>
        </div>

        {initialQuery && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-sm">
            <span className="text-muted-foreground">
              Showing{" "}
              <strong className="font-semibold text-foreground tabular-nums">
                {filteredProjects.length}
              </strong>{" "}
              match{filteredProjects.length === 1 ? "" : "es"} for &ldquo;
              {initialQuery}&rdquo;
            </span>
            <Link
              href="/projects"
              className="rounded-md font-medium text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Clear
            </Link>
          </div>
        )}
      </div>

      {clients.length === 0 ? (
        <Card className="space-y-3 p-8 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            No client organizations yet
          </p>
          <p>
            Create your first client organization to start tracking milestones,
            client-visible tasks, and portal invites.
          </p>
          <div>
            <Button variant="primary" onClick={() => setClientModalOpen(true)}>
              + New Client Org
            </Button>
          </div>
        </Card>
      ) : projects.length === 0 ? (
        <Card className="space-y-3 p-8 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">No projects yet</p>
          <p>
            You have {clients.length} client organization
            {clients.length === 1 ? "" : "s"} registered. Create a project to
            open an engagement workspace.
          </p>
          <div>
            <Button variant="primary" onClick={() => setProjectModalOpen(true)}>
              + New Project
            </Button>
          </div>
        </Card>
      ) : filteredProjects.length === 0 ? (
        <Card className="space-y-3 p-8 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            No matching projects for &ldquo;{initialQuery}&rdquo;
          </p>
          <p>
            Try searching by client name, project title, repository, milestone,
            or task.
          </p>
          <div>
            <Link
              href="/projects"
              className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Reset search
            </Link>
          </div>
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
    </div>
  );
}
