"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBlockquote,
  IconBold,
  IconCode,
  IconH2,
  IconH3,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
  IconMarkdown,
  IconPencil,
  IconPhoto,
  IconSeparatorHorizontal,
  IconSourceCode,
  IconStrikethrough,
  IconUnlink,
} from "@tabler/icons-react";

type EditorMode = "rich" | "markdown";
const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function isAllowedLinkHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^(https?:\/\/|mailto:|\/)/i.test(trimmed);
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 ${
        active
          ? "bg-foreground text-background shadow-xs"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return (
    <span
      aria-hidden="true"
      className="mx-0.5 hidden h-5 w-px bg-border sm:inline-block"
    />
  );
}

export interface TiptapMarkdownEditorProps {
  name: string;
  label: string;
  initialMarkdown: string;
  placeholder?: string;
  helperText?: string;
  minHeightClass?: string;
  required?: boolean;
}

/**
 * Accessible Tiptap v3 Markdown editor that parses and serializes Markdown
 * cleanly via `@tiptap/markdown`, supports inline R2 image uploads, and exposes
 * a hidden `<input>` for Next.js Server Actions.
 */
export default function TiptapMarkdownEditor({
  name,
  label,
  initialMarkdown,
  placeholder = "Write your content here…",
  helperText,
  minHeightClass = "min-h-[260px]",
  required = false,
}: TiptapMarkdownEditorProps) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const rawId = `${baseId}-raw`;
  const linkInputId = `${baseId}-link-url`;
  const hintId = `${baseId}-hint`;
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [markdown, setMarkdown] = useState(initialMarkdown);
  const [mode, setMode] = useState<EditorMode>("rich");
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [, setSelectionTick] = useState(0);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          autolink: true,
        },
      }),
      Image.configure({
        inline: false,
      }),
      Markdown,
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialMarkdown,
    contentType: "markdown",
    editorProps: {
      attributes: {
        class: `${minHeightClass} px-4 py-3.5 focus:outline-none`,
        "aria-labelledby": labelId,
        ...(helperText ? { "aria-describedby": hintId } : {}),
      },
    },
    onUpdate({ editor: instance }) {
      setMarkdown(instance.getMarkdown());
    },
    onSelectionUpdate() {
      setSelectionTick((tick) => tick + 1);
    },
  });

  const stats = useMemo(() => {
    const trimmed = markdown.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.ceil(words / 220));
    return { words, minutes };
  }, [markdown]);

  function switchMode(next: EditorMode) {
    if (next === mode) return;
    if (next === "markdown") {
      if (editor) {
        setMarkdown(editor.getMarkdown());
      }
      setLinkBarOpen(false);
      setLinkError("");
      setMode("markdown");
      return;
    }

    if (editor) {
      editor.commands.setContent(markdown, { contentType: "markdown" });
    }
    setMode("rich");
  }

  function toggleLinkBar() {
    if (!editor || mode !== "rich") return;
    if (linkBarOpen) {
      setLinkBarOpen(false);
      setLinkError("");
      return;
    }
    const currentHref = String(editor.getAttributes("link").href ?? "");
    setLinkUrl(currentHref);
    setLinkError("");
    setLinkBarOpen(true);
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkBarOpen(false);
      setLinkError("");
      return;
    }
    if (!isAllowedLinkHref(trimmed)) {
      setLinkError("Use an https://, http://, mailto:, or / relative URL.");
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: trimmed })
      .run();
    setLinkBarOpen(false);
    setLinkError("");
  }

  async function uploadInlineImage(file: File) {
    setImageError("");
    if (file.type && !ALLOWED_IMAGE_MIME.has(file.type)) {
      setImageError("Upload a valid PNG, JPG, WEBP, or GIF image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setImageError("Inline image must be 5 MB or smaller.");
      return;
    }

    setImageUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        detail?: string;
      };
      if (!res.ok || !data.url) {
        setImageError(data.detail || "Failed to upload inline image.");
        return;
      }

      const alt = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ");
      if (mode === "rich" && editor) {
        editor.chain().focus().setImage({ src: data.url, alt }).run();
        setMarkdown(editor.getMarkdown());
      } else {
        setMarkdown((prev) => `${prev.trimEnd()}\n\n![${alt}](${data.url})\n`);
      }
    } catch {
      setImageError("Network error while uploading inline image.");
    } finally {
      setImageUploading(false);
    }
  }

  const richDisabled = mode !== "rich" || !editor;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-foreground">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-1 text-destructive">
              *
            </span>
          )}
        </span>

        <div
          role="group"
          aria-label="Editor view mode"
          className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5"
        >
          <button
            type="button"
            aria-pressed={mode === "rich"}
            onClick={() => switchMode("rich")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              mode === "rich"
                ? "bg-card font-semibold text-foreground shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconPencil size={13} stroke={1.75} aria-hidden="true" />
            <span>Rich Text</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "markdown"}
            onClick={() => switchMode("markdown")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              mode === "markdown"
                ? "bg-card font-semibold text-foreground shadow-xs"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconMarkdown size={13} stroke={1.75} aria-hidden="true" />
            <span>Markdown</span>
          </button>
        </div>
      </div>

      <input type="hidden" name={name} value={markdown} />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void uploadInlineImage(file);
        }}
        className="visually-hidden"
        aria-label="Insert image from computer"
      />

      <div className="overflow-hidden rounded-xl border border-input bg-background focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        {/* Toolbar */}
        <div
          role="toolbar"
          aria-label="Markdown formatting toolbar"
          className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/35 px-2.5 py-2"
        >
          <ToolbarButton
            label="Bold"
            active={Boolean(editor?.isActive("bold"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <IconBold size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Italic"
            active={Boolean(editor?.isActive("italic"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <IconItalic size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Strikethrough"
            active={Boolean(editor?.isActive("strike"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <IconStrikethrough size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Inline code"
            active={Boolean(editor?.isActive("code"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleCode().run()}
          >
            <IconCode size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton
            label="Heading 2"
            active={Boolean(editor?.isActive("heading", { level: 2 }))}
            disabled={richDisabled}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <IconH2 size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 3"
            active={Boolean(editor?.isActive("heading", { level: 3 }))}
            disabled={richDisabled}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            <IconH3 size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Bullet list"
            active={Boolean(editor?.isActive("bulletList"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <IconList size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            active={Boolean(editor?.isActive("orderedList"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <IconListNumbers size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Blockquote"
            active={Boolean(editor?.isActive("blockquote"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <IconBlockquote size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Code block"
            active={Boolean(editor?.isActive("codeBlock"))}
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          >
            <IconSourceCode size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Horizontal divider"
            disabled={richDisabled}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            <IconSeparatorHorizontal
              size={16}
              stroke={1.75}
              aria-hidden="true"
            />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton
            label="Insert or edit link"
            active={linkBarOpen || Boolean(editor?.isActive("link"))}
            disabled={richDisabled}
            onClick={toggleLinkBar}
          >
            <IconLink size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Remove link"
            disabled={richDisabled || !editor?.isActive("link")}
            onClick={() => {
              editor?.chain().focus().extendMarkRange("link").unsetLink().run();
              setLinkBarOpen(false);
            }}
          >
            <IconUnlink size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={
              imageUploading
                ? "Uploading inline image…"
                : "Insert image from PC (R2)"
            }
            disabled={imageUploading}
            onClick={() => imageInputRef.current?.click()}
          >
            <IconPhoto size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton
            label="Undo"
            disabled={richDisabled || !editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <IconArrowBackUp size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Redo"
            disabled={richDisabled || !editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <IconArrowForwardUp size={16} stroke={1.75} aria-hidden="true" />
          </ToolbarButton>
        </div>

        {/* Inline Link Bar (rich mode only) */}
        {linkBarOpen && mode === "rich" && (
          <div className="flex flex-col gap-2 border-b border-border bg-muted/25 px-3 py-2 sm:flex-row sm:items-center">
            <label htmlFor={linkInputId} className="visually-hidden">
              Link destination URL
            </label>
            <input
              id={linkInputId}
              type="url"
              value={linkUrl}
              onChange={(e) => {
                setLinkUrl(e.currentTarget.value);
                setLinkError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setLinkBarOpen(false);
                  setLinkError("");
                }
              }}
              placeholder="https://example.com or /projects/..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={applyLink}
                className="inline-flex h-9 items-center rounded-lg bg-foreground px-3 text-xs font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Apply link
              </button>
              <button
                type="button"
                onClick={() => {
                  setLinkBarOpen(false);
                  setLinkError("");
                }}
                className="inline-flex h-9 items-center rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Cancel
              </button>
            </div>
            {linkError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {linkError}
              </p>
            )}
          </div>
        )}

        {imageError && (
          <p
            role="alert"
            className="border-b border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          >
            {imageError}
          </p>
        )}

        {/* Editor Surface */}
        {mode === "rich" ? (
          <div className="tiptap-editor max-h-[26rem] overflow-y-auto">
            {editor ? (
              <EditorContent editor={editor} />
            ) : (
              <div
                aria-busy="true"
                className={`${minHeightClass} px-4 py-3.5 text-sm text-muted-foreground`}
              >
                Loading rich-text editor…
              </div>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor={rawId} className="visually-hidden">
              {label} (raw Markdown)
            </label>
            <textarea
              id={rawId}
              value={markdown}
              onChange={(e) => setMarkdown(e.currentTarget.value)}
              placeholder={placeholder}
              spellCheck={false}
              className={`block w-full resize-y bg-background px-4 py-3.5 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none ${minHeightClass}`}
            />
          </div>
        )}

        {/* Footer stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span>
            {imageUploading
              ? "Uploading inline image to R2…"
              : mode === "rich"
                ? "Rich text synced to Markdown"
                : "Editing raw Markdown source"}
          </span>
          <span className="tabular-nums">
            {stats.words} {stats.words === 1 ? "word" : "words"} · ~
            {stats.minutes} min read
          </span>
        </div>
      </div>

      {helperText && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {helperText}
        </p>
      )}
    </div>
  );
}
