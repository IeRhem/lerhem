import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { ProjectsSkeleton } from "@/components/AdminSkeletons";
import { requireAdminSession } from "@/lib/session";
import ProjectsManagerClient from "./ProjectsManagerClient";

export const metadata: Metadata = {
  title: "Projects & Clients | leRhem Portal",
};

async function ProjectsData({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ accessToken }, resolvedParams] = await Promise.all([
    requireAdminSession(),
    searchParams,
  ]);
  const api = createApiClient({ accessToken });
  const [clients, projects, invitesPage] = await Promise.all([
    api.listClients(),
    api.adminListProjects(),
    api.listInvites({ limit: 50, offset: 0 }),
  ]);

  const initialQuery =
    typeof resolvedParams.q === "string" ? resolvedParams.q.trim() : "";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
          Clients, Milestones &amp; Tasks
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage client workspaces, delivery milestones, and portal visibility.
        </p>
      </header>
      <ProjectsManagerClient
        clients={clients}
        projects={projects}
        initialInvitesPage={invitesPage}
        initialQuery={initialQuery}
      />
    </div>
  );
}

export default function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<ProjectsSkeleton />}>
      <ProjectsData searchParams={searchParams} />
    </Suspense>
  );
}
