"use client";

import { useId, useMemo } from "react";
import { IconX } from "@tabler/icons-react";

export interface CommaTagInputProps {
  name: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  hint?: string;
}

/**
 * Comma-separated tag/tech-stack input with live chip preview and one-click removal.
 */
export default function CommaTagInput({
  name,
  label,
  value,
  onChange,
  placeholder = "Next.js, Django, PostgreSQL",
  hint = "Separate each item with a comma.",
}: CommaTagInputProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;

  const tags = useMemo(() => {
    const seen = new Set<string>();
    const parsed: string[] = [];
    for (const raw of value.split(",")) {
      const cleaned = raw.trim();
      const key = cleaned.toLowerCase();
      if (cleaned && !seen.has(key)) {
        seen.add(key);
        parsed.push(cleaned);
      }
    }
    return parsed;
  }, [value]);

  function removeTag(target: string) {
    const targetLower = target.toLowerCase();
    const remaining = value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item && item.toLowerCase() !== targetLower);
    onChange(remaining.join(", "));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        name={name}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        placeholder={placeholder}
        aria-describedby={hint ? hintId : undefined}
        className="w-full rounded-xl border border-input bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      {hint && (
        <span id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </span>
      )}
      {tags.length > 0 && (
        <ul
          aria-label={`${label} preview`}
          className="flex flex-wrap gap-1.5 pt-0.5"
        >
          {tags.map((tag) => (
            <li
              key={tag}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium text-foreground"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove ${tag}`}
                className="inline-flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
              >
                <IconX size={11} stroke={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
