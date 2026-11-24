import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import ProjectsManagerClient from "./ProjectsManagerClient";

async function ProjectsData() {
  const { accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [clients, projects] = await Promise.all([
    api.listClients(),
    api.adminListProjects(),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold tracking-wider text-secondary uppercase">
          Delivery & Portals
        </p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-foreground">
          Clients, Milestones & Tasks
        </h1>
      </header>
      <ProjectsManagerClient clients={clients} projects={projects} />
    </div>
  );
}

export default function AdminProjectsPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">Loading projects…</p>
      }
    >
      <ProjectsData />
    </Suspense>
  );
}
