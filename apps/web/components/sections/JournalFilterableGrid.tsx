"use client";

import { useMemo, useState } from "react";
import type { JournalEntryData } from "@/components/shared/JournalCard";
import JournalCards from "./JournalCards";

export interface FilterableJournalItem extends JournalEntryData {
  tags: string[];
}

export default function JournalFilterableGrid({
  entries,
}: {
  entries: FilterableJournalItem[];
}) {
  const [selectedTag, setSelectedTag] = useState<string>("ALL");

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const rawTag of entry.tags) {
        const tag = rawTag.trim();
        if (!tag) continue;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [entries]);

  const filtered = useMemo(() => {
    if (selectedTag === "ALL") return entries;
    return entries.filter((entry) =>
      entry.tags.some(
        (t) => t.trim().toLowerCase() === selectedTag.toLowerCase(),
      ),
    );
  }, [entries, selectedTag]);

  if (tags.length === 0) {
    return <JournalCards entries={entries} />;
  }

  return (
    <div className="space-y-6">
      <div
        role="region"
        aria-label="Filter journal entries by topic"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Topics
          </span>
          <button
            type="button"
            aria-pressed={selectedTag === "ALL"}
            onClick={() => setSelectedTag("ALL")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              selectedTag === "ALL"
                ? "bg-foreground text-background"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            All
          </button>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={selectedTag === tag}
              onClick={() => setSelectedTag(tag)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selectedTag === tag
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
        <p
          role="status"
          aria-live="polite"
          className="text-xs text-muted-foreground tabular-nums"
        >
          {filtered.length} of {entries.length}
        </p>
      </div>

      {filtered.length > 0 ? (
        <JournalCards entries={filtered} />
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-base text-muted-foreground">
            No articles tagged &ldquo;{selectedTag}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSelectedTag("ALL")}
            className="mt-4 rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Show all articles
          </button>
        </div>
      )}
    </div>
  );
}
