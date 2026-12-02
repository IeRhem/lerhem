"use client";

import { useMemo, useState } from "react";
import type { ProjectCardData } from "@/components/shared/ProjectCard";
import ProjectCards from "./ProjectCards";

export interface FilterableProjectItem extends ProjectCardData {
  techStack: string[];
}

export default function ProjectsFilterableGrid({
  projects,
}: {
  projects: FilterableProjectItem[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedTech, setSelectedTech] = useState<string>("ALL");

  const categories = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.category.trim()).filter(Boolean)),
      ).sort(),
    [projects],
  );

  const techTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const project of projects) {
      for (const rawTag of project.techStack) {
        const tag = rawTag.trim();
        if (!tag) continue;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [projects]);

  const showFilters = categories.length > 1 || techTags.length > 1;

  const filtered = useMemo(() => {
    return projects.filter((project) => {
      if (
        selectedCategory !== "ALL" &&
        project.category.trim() !== selectedCategory
      ) {
        return false;
      }
      if (
        selectedTech !== "ALL" &&
        !project.techStack.some(
          (t) => t.trim().toLowerCase() === selectedTech.toLowerCase(),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [projects, selectedCategory, selectedTech]);

  if (!showFilters) {
    return <ProjectCards projects={projects} />;
  }

  return (
    <div className="space-y-8">
      <div
        role="region"
        aria-label="Filter projects"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        {categories.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Category
            </span>
            <button
              type="button"
              aria-pressed={selectedCategory === "ALL"}
              onClick={() => setSelectedCategory("ALL")}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selectedCategory === "ALL"
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  selectedCategory === category
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        )}

        {techTags.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Stack
            </span>
            <button
              type="button"
              aria-pressed={selectedTech === "ALL"}
              onClick={() => setSelectedTech("ALL")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selectedTech === "ALL"
                  ? "bg-secondary text-secondary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Any stack
            </button>
            {techTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={selectedTech === tag}
                onClick={() => setSelectedTech(tag)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  selectedTech === tag
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        <p
          role="status"
          aria-live="polite"
          className="text-xs text-muted-foreground tabular-nums"
        >
          Showing {filtered.length} of {projects.length} projects
        </p>
      </div>

      {filtered.length > 0 ? (
        <ProjectCards projects={filtered} />
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-base text-muted-foreground">
            No published case studies match the selected filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("ALL");
              setSelectedTech("ALL");
            }}
            className="mt-4 rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
