import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import TasksBoardClient from "./TasksBoardClient";

export const metadata: Metadata = {
  title: "Tasks Board | leRhem Portal",
};

async function TasksData() {
  const { accessToken } = await requireAdminSession();
  const projects = await createApiClient({ accessToken }).listAdminProjects();
  return <TasksBoardClient projects={projects} />;
}

export default function TasksPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Tasks &amp; Delivery Board
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track execution across all projects with Kanban or list views, and
          toggle which tasks appear live in each client&apos;s portal.
        </p>
      </header>
      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        }
      >
        <TasksData />
      </Suspense>
    </div>
  );
}
