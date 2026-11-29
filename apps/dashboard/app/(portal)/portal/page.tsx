import Link from "next/link";
import { Suspense } from "react";
import { createApiClient } from "@lerhem/api-client";
import { Badge, Button, Card } from "@lerhem/ui";
import { logoutAction } from "@/app/actions/auth";
import { formatStatusLabel } from "@/lib/formatters";
import { requireSession } from "@/lib/session";
import PortalClientCommentForm from "./PortalClientCommentForm";

async function ClientPortalContent() {
  const { user, accessToken } = await requireSession();
  const projects = await createApiClient({ accessToken }).portalListProjects();

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-10 sm:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-bitcount text-3xl text-secondary">leRhem Portal</p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            Hello, {user.full_name || user.email}
          </h1>
          <p className="text-sm text-muted-foreground">
            Live milestone progress and deliverable updates on your builds.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === "ADMIN" && (
            <Link
              href="/overview"
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              &larr; Admin OS
            </Link>
          )}
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {projects.length === 0 ? (
        <Card className="p-8 text-muted-foreground">
          No active projects are assigned to your account yet. Once your
          engagement kicks off, milestones and tasks appear here automatically.
        </Card>
      ) : (
        <div className="space-y-8">
          {projects.map((project) => (
            <Card key={project.id} className="space-y-8 p-6 sm:p-8">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{project.organization_name}</Badge>
                    <Badge variant="primary">{formatStatusLabel(project.status)}</Badge>
                  </div>
                  <div className="flex gap-3 text-sm">
                    {project.staging_url && (
                      <a
                        href={project.staging_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-secondary underline underline-offset-4"
                      >
                        Staging preview
                      </a>
                    )}
                    {project.production_url && (
                      <a
                        href={project.production_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-foreground underline underline-offset-4"
                      >
                        Production
                      </a>
                    )}
                  </div>
                </div>

                <h2 className="font-heading text-3xl font-bold text-foreground">
                  {project.name}
                </h2>
                {project.summary && (
                  <p className="text-muted-foreground">{project.summary}</p>
                )}

                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span>Overall Milestone Progress</span>
                    <span>{project.progress_percent}%</span>
                  </div>
                  <progress
                    value={project.progress_percent}
                    max={100}
                    className="h-3 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
                  >
                    {project.progress_percent}%
                  </progress>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <section aria-label="Milestones" className="space-y-3">
                  <h3 className="font-heading text-lg font-semibold">
                    Milestones
                  </h3>
                  {project.milestones.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Milestones are being scheduled.
                    </p>
                  ) : (
                    <ol className="space-y-2.5">
                      {project.milestones.map((ms) => (
                        <li
                          key={ms.id}
                          className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3"
                        >
                          <span className="text-sm font-medium text-foreground">
                            {ms.title}
                          </span>
                          <Badge
                            variant={
                              ms.status === "COMPLETED" ? "primary" : "outline"
                            }
                          >
                            {formatStatusLabel(ms.status)}
                          </Badge>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section aria-label="Deliverable tasks" className="space-y-3">
                  <h3 className="font-heading text-lg font-semibold">
                    Active Deliverables
                  </h3>
                  {project.visible_tasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No client-facing tasks posted yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {project.visible_tasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-xl border border-border bg-background p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-medium text-foreground">
                              {task.title}
                            </h4>
                            <Badge
                              variant={
                                task.status === "DONE" ? "primary" : "outline"
                              }
                            >
                              {formatStatusLabel(task.status)}
                            </Badge>
                          </div>
                          {task.description && (
                            <p className="mt-1 text-sm text-muted-foreground">
                              {task.description}
                            </p>
                          )}

                          {task.comments.length > 0 && (
                            <div className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-xs">
                              {task.comments.map((c) => (
                                <p key={c.id} className="text-muted-foreground">
                                  <strong className="text-foreground">
                                    {c.author_name}:
                                  </strong>{" "}
                                  {c.body}
                                </p>
                              ))}
                            </div>
                          )}

                          <PortalClientCommentForm
                            taskId={task.id}
                            taskTitle={task.title}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ClientPortalPage() {
  return (
    <main className="min-h-screen bg-background">
      <Suspense
        fallback={
          <p className="p-10 text-sm text-muted-foreground">
            Loading your project portal…
          </p>
        }
      >
        <ClientPortalContent />
      </Suspense>
    </main>
  );
}
