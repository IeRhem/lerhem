<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

Instructions for any AI coding agent (Claude Code, Cursor, Antigravity, etc.) working in this Turborepo.

## Project

leRhem (Rhema Joseph) — personal portfolio, freelance operating system, and client portal for a full-stack developer based in Taraba, Nigeria.

## Monorepo Architecture

- `apps/web` — Public portfolio (`lerhem.space`, Next.js 16 App Router, port `3000`). Primary goal: help visitors understand what's built or click "Get in touch."
- `apps/dashboard` — Invite-only Admin OS & Client Portal (`dash.lerhem.space`, Next.js 16 App Router, port `3001`).
- `apps/api` — Django + Django Ninja backend & Django-Q2 worker (`api.lerhem.space`, port `8000`, managed via `uv`).
- `packages/ui` (`@lerhem/ui`) — Single shared CSS-variable theme (`theme.css`) and hand-built accessible UI primitives.
- `packages/api-client` (`@lerhem/api-client`) — OpenAPI-generated TypeScript types and typed API client from Django Ninja.
- `packages/typescript-config` & `packages/eslint-config` — Shared tooling configs.

## Stack & Design System Rules

- Next.js 16 (App Router, `cacheComponents: true`, `proxy.ts`), TypeScript, Tailwind CSS v4.
- Theme lives entirely in `packages/ui/src/styles/theme.css` as CSS variables (`--primary`, `--secondary`, `--muted`, `--radius`, etc.). Do not introduce a second color system, hardcoded hex values, or inline color styles — use the existing variables so the theme stays swappable from one file.
- **`apps/web` & `packages/ui` are strictly hand-built** — no UI component libraries (no shadcn/ui, no Radix, no MUI). `apps/dashboard` shares `@lerhem/ui` and may use targeted headless utilities (e.g. drag-and-drop, data tables, charts) styled strictly with the shared CSS variables.
- Accessibility for interactive components is on us: disclosures/accordions need keyboard support and `aria-expanded`, modal overlays use native `<dialog>` (`showModal()`), and forms require proper `<label>` associations and validation feedback.
- **Browser Support**: Baseline Widely available features are safe without fallbacks; Newly/Limited available web platform features (such as `<dialog closedby>` or Popover) must include lightweight feature-detected progressive fallbacks.

## Conventions

- **Components**: PascalCase filenames, one component per file.
- **Server vs Client**: default to Server Components. Add `"use client"` only where real interactivity is needed.
- **Images**: always `next/image`, never a raw `<img>` tag.
- **Fonts**: wired up via `next/font` in each app's `app/layout.tsx`.

## Content rules (non-negotiable)

- **Never commit placeholder content.** No Lorem ipsum, no Figma-ipsum, no fictional dummy entries.
- If real content (a case study, a testimonial, a journal post) isn't published yet in `apps/api`, `apps/web` hides the section cleanly rather than rendering filler.

## Commands

- `pnpm dev` — starts `web` (`:3000`), `dashboard` (`:3001`), and `api` (`:8000`) via Turborepo
- `pnpm build` — production build across all workspaces; run before calling any feature done
- `pnpm lint` — lint check across workspaces
- `pnpm generate:api` — exports OpenAPI schema from `apps/api` and regenerates `@lerhem/api-client`

Package manager is `pnpm` for JS/TS and `uv` for Python (`apps/api`).

## Git & GitHub Workflow

- At the end of every completed change or phase, once verification (`uv run python manage.py test`, `pnpm generate:api` when API schemas change, `pnpm lint`, and `pnpm build`) passes, stage and commit the changes with a clear, descriptive commit message and push them to the active GitHub branch (`git push`, or `git push -u origin <branch>` when pushing the active branch for the first time to establish an upstream).
- Keep commits atomic per feature or phase and never commit `.env` files, secrets, or untracked scratch artifacts.

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
