"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFile,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";
import type { ProjectDocumentOut } from "@lerhem/api-client";
import { deleteProjectDocumentAction } from "@/app/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ProjectDocumentsBar({
  projectId,
  projectName,
  documents,
}: {
  projectId: string;
  projectName: string;
  documents: ProjectDocumentOut[];
}) {
  const router = useRouter();
  const titleId = useId();
  const visibleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [docTitle, setDocTitle] = useState("");
  const [clientVisible, setClientVisible] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError("");
    if (file.size > 10 * 1024 * 1024) {
      setError("Document must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", docTitle.trim());
      formData.append("is_client_visible", String(clientVisible));

      const res = await fetch(`/api/projects/${projectId}/documents`, {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => ({}))) as {
        detail?: string;
      };
      if (!res.ok) {
        setError(payload.detail || "Failed to upload document.");
        return;
      }
      setDocTitle("");
      router.refresh();
    } catch {
      setError("Network error while uploading document.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="border-t border-border bg-muted/15 px-6 py-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <IconFile
            size={18}
            stroke={1.75}
            className="text-secondary"
            aria-hidden="true"
          />
          <h3 className="font-heading text-base font-semibold text-foreground tabular-nums">
            Project Files &amp; Vault ({documents.length})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor={titleId} className="visually-hidden">
            Document title
          </label>
          <input
            id={titleId}
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.currentTarget.value)}
            placeholder="Optional file label (e.g. Proposal v2)"
            className="h-9 min-w-44 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />

          <label
            htmlFor={visibleId}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-foreground"
          >
            <input
              id={visibleId}
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.currentTarget.checked)}
              className="size-3.5 accent-secondary"
            />
            <span>Client visible</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.zip,.txt,.md,.csv,.docx,.xlsx"
            onChange={handleFileSelect}
            className="visually-hidden"
            aria-label={`Upload document to ${projectName}`}
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
          >
            <IconUpload size={14} stroke={1.75} aria-hidden="true" />
            <span>{uploading ? "Uploading to R2…" : "Upload File"}</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      {documents.length > 0 && (
        <ul className="mt-3 divide-y divide-border/70 rounded-xl border border-border bg-card">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground break-words">
                    {doc.title}
                  </span>
                  <StatusBadge
                    tone={doc.is_client_visible ? "primary" : "neutral"}
                    icon={
                      doc.is_client_visible ? (
                        <IconEye size={12} stroke={2} aria-hidden="true" />
                      ) : (
                        <IconEyeOff size={12} stroke={2} aria-hidden="true" />
                      )
                    }
                  >
                    {doc.is_client_visible ? "Portal" : "Internal"}
                  </StatusBadge>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {doc.original_filename} · {formatBytes(doc.size_bytes)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <a
                  href={`/api/portal/documents/${doc.id}`}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <IconDownload size={13} stroke={1.75} aria-hidden="true" />
                  <span>Download</span>
                </a>
                <form action={deleteProjectDocumentAction}>
                  <input type="hidden" name="document_id" value={doc.id} />
                  <SubmitButton
                    variant="ghost"
                    size="sm"
                    pendingLabel="…"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Delete file "${doc.title}"`}
                  >
                    <IconTrash size={14} stroke={1.75} aria-hidden="true" />
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
