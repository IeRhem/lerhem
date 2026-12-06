import type { Metadata } from "next";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { requireAdminSession } from "@/lib/session";
import TasksBoardClient from "./TasksBoardClient";

export const metadata: Metadata = {
  title: "Tasks & Timeline | leRhem Portal",
};

async function TasksData() {
  const { accessToken } = await requireAdminSession();
  const api = createApiClient({ accessToken });
  const [tasks, plans, projects] = await Promise.all([
    api.adminListTasks(),
    api.adminListPlans(),
    api.adminListProjects(),
  ]);
  return <TasksBoardClient tasks={tasks} plans={plans} projects={projects} />;
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-busy="true"
          className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20.5rem]"
        >
          <div className="h-[36rem] animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-[36rem] animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      }
    >
      <TasksData />
    </Suspense>
  );
}
