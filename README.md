# leRhem — Monorepo (Portfolio, Admin OS & Client Portal)

Turborepo powering **leRhem** (Rhema Joseph): public portfolio, freelance operating system, and invite-only client portal.

## Workspaces

| Path | Package | Port | Description |
| :--- | :--- | :--- | :--- |
| `apps/web` | `@lerhem/web` | `3000` | Public portfolio (`lerhem.space`) — Next.js 16, Tailwind v4, Shiki Markdown, lead intake |
| `apps/dashboard` | `@lerhem/dashboard` | `3001` | Admin OS & Client Portal (`dash.lerhem.space`) — Next.js 16, HttpOnly JWT sessions |
| `apps/api` | `@lerhem/api` | `8000` | Django + Django Ninja API & Django-Q2 background worker (`api.lerhem.space`) |
| `packages/ui` | `@lerhem/ui` | — | Single CSS-variable theme (`theme.css`) & hand-built accessible primitives |
| `packages/api-client` | `@lerhem/api-client` | — | OpenAPI-generated TypeScript schema & typed API client |

## Quick Start

1. Copy `.env.example` to `.env` (uses local SQLite automatically if `DATABASE_URL` is unset, or start PostgreSQL 17 with `pnpm db:up`).
2. Install JS/TS & Python dependencies:
   ```bash
   pnpm install
   cd apps/api && uv sync && uv run python manage.py migrate
   ```
3. Create your admin account:
   ```bash
   cd apps/api && uv run python manage.py createsuperuser
   ```
4. Start all apps together via Turborepo:
   ```bash
   pnpm dev
   ```

## Common Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Run `web` (`:3000`), `dashboard` (`:3001`), and `api` (`:8000`) |
| `pnpm build` | Build all apps and verify Django system checks |
| `pnpm lint` | Run ESLint 9 + Django checks across all workspaces |
| `pnpm typecheck` | Type-check all TypeScript packages & apps |
| `pnpm generate:api` | Export OpenAPI 3.1 from Django Ninja & regenerate `@lerhem/api-client` |
| `pnpm db:up` | Start local PostgreSQL 17 container (`podman compose` / `docker compose`) |
