"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import {
  IconLink,
  IconPhoto,
  IconRefresh,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface BannerImageUploaderProps {
  name: string;
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  altText?: string;
  hint?: string;
}

/**
 * Uploads PNG, JPG, WEBP, or GIF cover banners directly from the user's computer
 * to `/api/media/upload`, previews via `next/image`, and emits a hidden form field.
 */
export default function BannerImageUploader({
  name,
  label,
  value,
  onChange,
  altText,
  hint = "Upload PNG, JPG, WEBP, or GIF up to 5 MB (16:9 recommended).",
}: BannerImageUploaderProps) {
  const inputId = useId();
  const urlInputId = useId();
  const labelId = `${inputId}-label`;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [uploadNotice, setUploadNotice] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);

  async function uploadFile(file: File) {
    setError("");
    setUploadNotice("");
    if (file.type && !ALLOWED_IMAGE_MIME.has(file.type)) {
      setError("Upload a valid PNG, JPG, WEBP, or GIF image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        url?: string;
        storage?: string;
        detail?: string;
      };

      if (!response.ok || !payload.url) {
        setError(payload.detail || "Failed to upload banner image.");
        return;
      }

      onChange(payload.url);
      setUploadNotice(
        payload.storage === "r2"
          ? "Uploaded to Cloudflare R2."
          : "Uploaded to media storage.",
      );
    } catch {
      setError("Network error while uploading banner image.");
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) {
      void uploadFile(file);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-foreground">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <IconLink size={13} stroke={1.75} aria-hidden="true" />
          <span>{showUrlInput ? "Hide URL field" : "Paste URL instead"}</span>
        </button>
      </div>

      <input type="hidden" name={name} value={value} />
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="visually-hidden"
        aria-labelledby={labelId}
      />

      {value ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`overflow-hidden rounded-xl border bg-muted/25 transition-colors ${
            dragging ? "border-secondary" : "border-border"
          }`}
        >
          <div className="relative aspect-video max-h-60 w-full bg-muted">
            <Image
              src={value}
              alt={altText ? `${altText} banner preview` : "Banner preview"}
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3.5 py-2.5">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
              {value}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <IconRefresh size={13} stroke={1.75} aria-hidden="true" />
                <span>{uploading ? "Uploading…" : "Replace"}</span>
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  onChange("");
                  setError("");
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <IconTrash size={13} stroke={1.75} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          aria-busy={uploading}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? "border-secondary bg-secondary/5"
              : "border-border bg-muted/20"
          }`}
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
            <IconPhoto size={18} stroke={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              {uploading
                ? "Uploading banner image…"
                : "Drop an image here or choose from your computer"}
            </p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
          >
            <IconUpload size={14} stroke={1.75} aria-hidden="true" />
            <span>{uploading ? "Uploading…" : "Upload from PC"}</span>
          </button>
        </div>
      )}

      {showUrlInput && (
        <div className="space-y-1">
          <label
            htmlFor={urlInputId}
            className="block text-xs font-medium text-muted-foreground"
          >
            Direct image URL
          </label>
          <input
            id={urlInputId}
            type="url"
            value={value}
            onChange={(e) => {
              setError("");
              onChange(e.currentTarget.value);
            }}
            placeholder="https://..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </div>
      )}

      {uploadNotice && !error && (
        <p role="status" className="text-xs font-medium text-foreground">
          {uploadNotice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
