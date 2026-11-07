# Phobos — Monorepo & Tech Stack

**Status:** Proposed
**Constraints:** self-hosted Docker, web/PWA plus future mobile, background media + AI processing, 10k–100k assets, multi-tenant-ready, French/English, small team.

---

## 1. Recommendation at a glance

| Layer | Choice |
|---|---|
| Monorepo | **pnpm workspaces + Turborepo** |
| Runtime | **Node.js 24 LTS**, TypeScript strict |
| Web | **Next.js (App Router) + React 19** — UI + BFF |
| API | **Hono + Zod OpenAPI on Node** — versioned `/api/v1` |
| API client | **openapi-typescript + openapi-fetch** generated from the spec |
| UI | **Tailwind CSS v4 + shadcn/ui (Radix) + Lucide + Motion** |
| Data | **Postgres 17 + Drizzle ORM + Drizzle Kit** |
| Auth | **Better Auth mounted in the API** (cookies for web, bearer for mobile) |
| Storage | **S3-compatible** (MinIO dev, Cloudflare R2 / S3 prod) + AWS SDK v3 |
| Jobs | **BullMQ + Redis** |
| Media | **sharp, ffmpeg/ffprobe, exifr, ThumbHash, archiver** |
| AI tagging | **SigLIP/CLIP via Transformers.js/ONNX**, local-first |
| Search | **Postgres FTS + pg_trgm + unaccent** |
| Client data | **TanStack Query, TanStack Virtual, nuqs, React Hook Form + Zod** |
| Uploads | **Uppy headless + S3 multipart** |
| i18n | **next-intl** with shared message catalogs |
| Email | **React Email + Nodemailer/SMTP** |
| Tests | **Vitest + Playwright + axe-core** |
| Quality | **ESLint + Prettier + tsc**, Turborepo boundaries |
| Deploy | **Docker Compose + Caddy only** — no orchestration layer |
| Observability | **Pino**, optional Sentry, Bull Board, health checks |

The rule behind the stack: **standard Node + Postgres + S3**, no Vercel-only features, no managed service the customer's server cannot run. The same code must work as a dedicated instance and as a hosted multi-workspace deployment.

---

## 2. Why this monorepo shape

The repository has three deployables plus an optional AI service and one shared product core:

1. **`apps/web`** — Next.js UI + BFF: server components, server actions, share pages.
2. **`apps/api`** — Hono API: auth, assets, folders, tags, shares, uploads, OpenAPI.
3. **`apps/worker`** — BullMQ consumer: media renditions, zip, purge, email.
4. **`apps/ai`** — optional BullMQ consumer: local SigLIP/CLIP tagging.
5. **`packages/*`** — schema, domain rules, services, storage, UI, i18n, email.

This gives us:

- One place to change the data model and all consumers at once.
- A stable API contract for the web app today and mobile apps later.
- A worker and AI service that can be scaled, restarted or disabled independently.
- A design system and translations shared across web, email and future apps.
- A future `apps/marketing` or `apps/admin` without forking the core.
- Atomic PRs: schema + service + API + UI + worker test in one change.

The API is first-class from day one because mobile is on the roadmap. Building it later would force a second auth model, a second contract and a painful extraction. The web app consumes the same API it will expose to mobile; it does not own a parallel API surface.

---

## 3. Repository layout

```
phobos/
├── apps/
│   ├── web/                    # Next.js: UI + BFF, server components/actions
│   ├── api/                    # Hono: auth, REST /api/v1, OpenAPI
│   ├── worker/                 # BullMQ: media, zip, purge, email
│   ├── ai/                     # optional BullMQ: local SigLIP/CLIP tagging
│   └── storybook/              # optional design-system workshop
├── packages/
│   ├── db/                     # Drizzle schema, client, migrations, seed
│   ├── auth/                   # Better Auth config, session, role mapping
│   ├── core/                   # Pure domain: roles, permissions, Zod DTOs
│   ├── services/               # Use-cases: assets, folders, tags, shares
│   ├── storage/                # S3 client, keys, presigned URLs, validation
│   ├── media/                  # sharp/ffmpeg/exif/ThumbHash pipeline
│   ├── ai/                     # Tagging provider interface, taxonomy, prompts
│   ├── jobs/                   # Queue names, payload schemas, enqueue helpers
│   ├── api-client/             # Generated OpenAPI client (web + mobile)
│   ├── ui/                     # Design system, tokens, Tailwind preset
│   ├── i18n/                   # fr/en messages, framework-agnostic translator
│   ├── email/                  # React Email templates + SMTP sender
│   ├── config/                 # Env validation, tsconfig, ESLint, constants
│   └── testing/                # Factories, fixtures, Playwright helpers
├── tooling/
│   ├── docker/                 # Dockerfiles, compose overrides
│   └── scripts/                # bootstrap, seed, release
├── docs/
│   ├── product-plan.md
│   ├── ux-spec.md
│   └── tech-stack.md
├── .github/workflows/
├── docker-compose.yml
├── pnpm-workspace.yaml
├── turbo.json
├── package.json
└── tsconfig.json
```

### Package responsibilities

| Package | Responsibility | Runtime |
|---|---|---|
| `db` | Drizzle schema, migrations, seed, DB client | server |
| `auth` | Better Auth config, session helpers, role mapping | server |
| `core` | Pure domain types, permissions, entitlements, Zod DTOs | shared |
| `services` | Use-cases orchestrating DB, storage, jobs, email | server-only |
| `storage` | S3 client, key naming, presigned URLs, object checks | server-only |
| `media` | Image/video probing, renditions, posters, ThumbHash | worker-only |
| `ai` | Tagging provider interface, taxonomy, prompt building, aggregation | shared/server |
| `jobs` | Queue names, job payload schemas, enqueue helpers | shared |
| `api-client` | Generated OpenAPI types and fetch client | shared |
| `ui` | Design system, tokens, Tailwind preset, primitives | client |
| `i18n` | `fr`/`en` messages, translator, date/number formatting | shared |
| `email` | React Email templates and SMTP sender | server-only |
| `config` | Env schemas, shared tsconfig, ESLint, constants | shared |
| `testing` | DB factories, fixtures, Playwright helpers | dev |

Internal packages are scoped `@phobos/*` (`@phobos/db`, `@phobos/ui`, `@phobos/services`, …). Apps are `@phobos/web`, `@phobos/api`, `@phobos/worker` and `@phobos/ai`.

### Dependency rules

```
apps/web     → api-client, ui, i18n, config
apps/api     → services, auth, core, config
apps/worker  → services, media, storage, jobs, db, email, config
apps/ai      → ai, jobs, storage, config

services     → db, core, storage, jobs, email
auth         → db, config
media        → storage, core
ai           → core
jobs         → core
api-client   → (generated; no app dependencies)
email        → i18n, config
ui           → (no domain dependencies)
core         → (no server dependencies)
i18n         → (no framework dependencies)
config       → (no app dependencies)
testing      → db, core, api-client
```

Use `import 'server-only'` in `db`, `auth`, `services`, `storage`, `media`, `ai`, `jobs` and `email` entry points. Enforce boundaries with Turborepo's package boundary checks or `dependency-cruiser`. A client component must never be able to pull the database into the browser bundle.

---

## 4. Monorepo tooling

### Why pnpm over npm or Bun

| | pnpm | npm | Bun |
|---|---|---|---|
| **Node module layout** | Strict, symlinked; a package can only import what it declares | Flat/hoisted; phantom dependencies can hide missing declarations | Symlinked, pnpm-like |
| **Disk/CI efficiency** | Content-addressable store, hard links, fast repeated installs | Slower, duplicates more | Fastest install |
| **Monorepo features** | Workspaces, filtering, catalogs, `pnpm deploy` | Workspaces, but no catalogs and weaker filtering | Workspaces, improving |
| **Native modules** | Proven with sharp, ffmpeg wrappers, Next.js | Proven | Riskier with native binaries and Next.js tooling |
| **Lockfile/CI/Docker** | Mature and predictable | Most ubiquitous | Newer; fewer battle-tested Docker/CI recipes |
| **Best fit** | Large TS monorepos | Small/simple repos | Bun-native apps |

We are standardizing on **pnpm as the package manager and Node as the runtime**. Bun is excellent, but mixing Bun installs with `sharp`, `ffmpeg` wrappers and Next.js's toolchain adds risk for a self-hosted product we have to support. npm would work, but pnpm's strictness, catalogs and disk efficiency directly pay off in this monorepo. This is a reversible tooling choice: if the team strongly prefers npm, the structure survives.

### pnpm workspaces

- `pnpm` for install speed, strict dependency resolution and disk efficiency.
- `pnpm-workspace.yaml` lists `apps/*` and `packages/*`.
- Use **pnpm catalogs** to keep versions identical across packages:

```yaml
packages:
  - "apps/*"
  - "packages/*"

catalog:
  next: ^16
  react: ^19
  typescript: ^5.9
  zod: ^4
```

Packages reference `"next": "catalog:"` etc. One place to upgrade, no version drift.

- `packageManager` in root `package.json` pins the pnpm version.
- `.nvmrc` / `engines` pins Node 24 LTS.

### Turborepo

Turborepo is the task graph and cache:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "ui": "tui",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "dev": { "cache": false, "persistent": true },
    "lint": { "dependsOn": ["^lint"] },
    "typecheck": { "dependsOn": ["^typecheck"] },
    "test": { "dependsOn": ["^build"], "outputs": ["coverage/**"] },
    "db:generate": { "cache": false },
    "db:migrate": { "cache": false },
    "db:seed": { "cache": false }
  }
}
```

- Local cache by default; remote cache optional (Vercel Remote Cache or self-hosted).
- `turbo lint typecheck test build` is the CI command.
- Keep packages as **just-in-time packages**: `exports` point to `src/index.ts`, Next.js uses `transpilePackages`, the worker bundles with `tsup`. No package build step in dev.
- Typecheck each package with `tsc --noEmit`; no project references unless typecheck time becomes a problem.

### Why Turborepo over Nx

Nx is excellent when you need generators, plugin ecosystems and strict module boundaries across many apps. This product has three apps plus an optional AI service and a dozen packages; Turborepo gives 90% of the value with far less config. If the repository grows to many apps or multiple teams, Nx can be revisited.

---

## 5. Application stack

### Web — Next.js App Router

- **Next.js** with React Server Components and server actions; no domain route handlers.
- **React 19**, TypeScript strict.
- **Tailwind CSS v4** with a shared preset from `packages/ui`.
- **shadcn/ui** primitives (Radix), customized in `packages/ui`; no default theme.
- **Lucide** icons.
- **Motion** (formerly Framer Motion) only for the selection bar, sheets, lightbox and upload tray. CSS transitions for everything else.
- **next-intl** for French/English, locale from user preference and workspace default.
- **nuqs** for typed URL state: search, filters, sort, view mode. Filter URLs become shareable and survive refresh.
- **TanStack Query** for client-side grid pagination, infinite scroll and optimistic mutations.
- **TanStack Virtual** for long grids/lists once the page exceeds ~200 items.
- **React Hook Form + Zod** for forms.
- **Sonner** for toasts, **Vaul** for mobile bottom sheets.
- **Uppy headless** (`@uppy/core` + `@uppy/aws-s3`) for multipart, resumable uploads with a custom UI.

Rendering strategy:

- Server Components fetch initial data through `packages/api-client`, forwarding the session cookie to the internal API.
- Server Actions call the API for mutations; they never touch the database directly.
- Browser-side queries go to same-origin `/api` through TanStack Query.
- No domain route handlers in Next.js. The API owns uploads, downloads, zip and signed URLs.
- Business logic lives in `packages/services`, consumed by the API and worker only.
- Use `<img>` with pre-generated renditions and `srcset`, not Next.js image optimization, because media is private and signed. `sharp` already produced the sizes.

### API — Hono + Zod OpenAPI

- **Hono** on Node (`@hono/node-server`), REST under `/api/v1`, OpenAPI spec at `/api/openapi.json`, docs at `/api/docs`.
- **`@hono/zod-openapi`** schemas are the source of truth for request/response validation and the generated client.
- **Better Auth** is mounted at `/api/auth/*` inside the API. Web uses cookie sessions; mobile uses the bearer plugin.
- **`packages/services`** contains the use-cases. Route handlers are thin: parse → authorize → call service → serialize.
- **`packages/api-client`** is generated with `openapi-typescript` + `openapi-fetch`, shared by the web app and future mobile clients.
- **Caddy** routes `/api/*` to the API and everything else to the web app, so the browser sees one origin. Web SSR calls `http://api:3001` internally with the forwarded cookie.
- Mobile calls `https://host/api/v1` with `Authorization: Bearer …`; CORS is allowlisted for webviews and browser clients.
- API health: `/api/health` (DB, Redis, S3), `/api/ready` for container orchestration.

**Route shape**

```
/api/auth/*                     Better Auth
/api/v1/workspaces/:ws/assets   list, get, update, delete
/api/v1/workspaces/:ws/uploads  init, complete, abort
/api/v1/workspaces/:ws/folders  tree, create, rename, move
/api/v1/workspaces/:ws/tags     list, create, merge
/api/v1/workspaces/:ws/shares   create, list, revoke, public view
/api/v1/workspaces/:ws/search   full-text + filters
/api/v1/workspaces/:ws/ai       settings, taxonomy, suggestions
```

### Why a job system (BullMQ + Redis)

HTTP requests must stay short. A 2 GB video cannot be transcoded inside an upload request, and AI inference is slower still. The queue is the boundary between “accepted” and “done”:

- **Media jobs** — thumbnails, previews, video posters, H.264 preview, EXIF, ThumbHash.
- **AI jobs** — image/video keyframe classification against the taxonomy.
- **Maintenance** — trash purge, orphan cleanup, usage reconciliation.
- **Delivery** — zip creation, transactional email.

What BullMQ gives us:

- Retries with exponential backoff, so a transient S3/ffmpeg failure does not lose work.
- Concurrency limits per queue: image jobs can run 4 at a time, video 2, AI 1–2.
- Delayed jobs and cron for purge/cleanup.
- Progress reporting, so the upload tray can show `Traitement…` / `Analyse…`.
- Dead-letter visibility and a Bull Board UI for operators.
- Backpressure: when a large import arrives, the queue grows; the web app stays responsive.

Postgres remains the source of truth for asset state (`processing`, `ready`, `ai_status`). Redis is ephemeral queue state; losing it should not lose media, only pending work that can be re-enqueued. Jobs are idempotent and keyed by asset + variant + model version.

Redis is also used for rate limiting auth, upload init and AI re-analysis. If we wanted to avoid Redis, `pg-boss` is the alternative, but BullMQ is stronger for video and AI workloads and gives us Bull Board.

### Worker — Node.js + BullMQ

- Separate Node process, no HTTP server.
- **BullMQ + Redis** for queues: `media.process`, `asset.purge`, `share.zip`, `email.send`.
- **sharp** for image renditions, **ffmpeg/ffprobe** for video posters and 720p H.264 previews, **exifr** for EXIF, **ThumbHash** for placeholders, **archiver** for zip streams.
- After media processing, enqueue `ai.tag` with the image rendition or extracted video keyframes.
- Idempotent jobs keyed by asset ID + variant; retries with exponential backoff; dead-letter queue.
- Concurrency: 4 image jobs, 2 video jobs by default (configurable per deployment).
- Graceful shutdown; health heartbeat; Bull Board behind admin auth.
- Worker Docker image includes `ffmpeg`, `ffprobe` and `sharp` native binaries.

### AI service — local tagging

- Separate optional Node process (`apps/ai`), consuming the `ai.tag` queue with concurrency 1–2.
- **Transformers.js / ONNX Runtime** loads a SigLIP or CLIP model once; computes image embeddings and compares them to cached text embeddings for the workspace taxonomy.
- **Video** gets 3–5 keyframes from the media worker; the AI service classifies each and aggregates scores into video-level suggestions.
- **Suggestions, not truth:** results are written to `tag_suggestions` with confidence, source, model and taxonomy version. Nothing becomes a tag until accepted, unless the workspace enables a high-confidence auto-apply threshold.
- **Provider interface** in `packages/ai`:
  - `local-clip` (default, no external calls)
  - `openai-vision` / `google-vision` (opt-in, renditions only, EXIF stripped)
  - `disabled`
- **Taxonomy** is data, not code: `taxonomy_labels` rows with `key`, `label_fr`, `label_en`, `prompt_en`, category and threshold. A seeded tourism taxonomy ships with the product; admins can edit it.
- **Embedding cache:** text embeddings for each taxonomy version are computed once and cached; per-image work is one vision embedding plus cosine similarity.
- **Hardware:** CPU baseline (quantized ONNX, 2–4 GB container); optional GPU profile for throughput. 10k images is a background job measured in hours, not a request blocker.
- **Offline/self-host:** models are pinned and baked into the image or downloaded to a cache volume at setup. No runtime calls to Hugging Face unless the operator allows it.
- **Privacy:** local by default. Cloud providers are explicit per workspace, receive renditions rather than originals, and never receive GPS/EXIF.

### Database — Postgres + Drizzle

- **Postgres 17**.
- **Drizzle ORM** + Drizzle Kit migrations. SQL-first, no query engine, good fit for generated columns, FTS indexes and future RLS.
- `postgres.js` driver over TCP.
- Extensions: `pg_trgm`, `unaccent`, `citext` for emails.
- IDs: UUIDv7 for time-sortable assets/shares; short random `public_id` for share URLs.
- Migrations run as a deploy step, never on app boot.
- Seed script creates a demo workspace, users, folders, tags, a tourism taxonomy and sample assets.
- AI tables: `taxonomy_labels` and `tag_suggestions`; accepted suggestions create `asset_tags` with source `ai` and confidence.

### Auth — Better Auth

- Better Auth runs inside `apps/api`, not inside Next.js.
- Email/password with verification, password reset, sessions.
- Organization plugin maps to **workspace**: members, invitations, roles.
- Custom capability matrix in `packages/core` (Owner / Admin / Contributor / Viewer).
- Web: HTTP-only, secure, SameSite=Lax cookies; Caddy keeps the API same-origin under `/api`.
- Mobile: Better Auth bearer plugin; tokens stored in the platform keychain. No cookie shims.
- Origin checks, CSRF protection for cookie sessions, rate limiting on login, reset and token endpoints.
- Later: 2FA, OIDC/SAML SSO. Better Auth keeps that path open without a vendor.

### Storage — S3-compatible

- MinIO locally, Cloudflare R2 or S3 in production.
- AWS SDK v3 for multipart and presigning.
- Browser and mobile upload directly to storage; neither the web app nor the API proxies bytes.
- Keys: `ws/{workspaceId}/assets/{assetId}/original.{ext}` and `.../r/{variant}.{format}`.
- 15-minute signed URL TTL; API handlers check session + workspace before redirecting.
- Magic-byte validation, size/pixel/duration limits, optional ClamAV hook.
- Thumbnail sizes: 480w (grid), 1280w (lightbox), poster for video. Originals untouched.

### Search — Postgres FTS

- `tsvector` generated column over title, description, filename, place, credit.
- `GIN` index on the vector; `pg_trgm` indexes on title and place for fuzzy matches.
- Tags filtered through `asset_tags` with `EXISTS`; no separate search service.
- Relevance via `ts_rank`, recency as a tiebreaker.
- Keyset pagination for date-sorted browse; offset pagination for search result pages.
- At 100k assets this is comfortably fast. Meilisearch/Typesense is a later option if search becomes a product differentiator.

### Email — React Email + SMTP

- React Email templates in `packages/email`: invite, verify, reset password.
- Nodemailer/SMTP; Mailpit locally; Resend optional in cloud.
- Templates use the shared `i18n` messages so French/English stay in sync.
- Emails are queued through BullMQ, not sent inline in a request.

---

## 6. Cross-cutting conventions

### Environment validation

`packages/config` exports Zod schemas:

- `apiEnv` — database, auth secret, S3, Redis, SMTP, CORS origins.
- `webEnv` — internal API URL, public app URL, default locale.
- `workerEnv` — database, S3, Redis, concurrency.
- `aiEnv` — queue URL, model path, provider keys, confidence defaults.

The API, web, worker and AI service fail fast at startup with a readable error if a variable is missing. `.env.example` at the root documents every variable.

### Type safety

- `strict: true`, `noUncheckedIndexedAccess: true`.
- Zod at every boundary: HTTP input, env, job payloads, S3 metadata.
- `unknown` + parse, never `any`.
- Shared DTOs in `packages/core`; OpenAPI generated from the API schemas; client types generated from the spec.
- DB row types inferred from Drizzle, but never leaked into UI components; map to view models in services.

### Testing

- **Vitest** for `core`, `services`, `storage`, `media`, `ai` and API route logic.
- **Playwright** for critical flows against the Docker stack: invite → upload → search → select → share → download → revoke.
- **OpenAPI contract tests**: validate the spec, generate the client, run a smoke flow as a mobile-style bearer client.
- **AI tests**: use a deterministic stub provider for CI; run a real-model smoke test only in the optional AI job. Assert suggestions never auto-apply unless configured.
- **axe-core** accessibility checks on library, detail, share and auth pages.
- Cross-tenant tests: workspace A cannot read workspace B by asset ID or share public ID, including direct API calls.
- Test fixtures: small JPEG, PNG, MP4 and a HEIC sample; not multi-gigabyte files.
- Integration tests use the Compose Postgres/Redis/MinIO, not mocks, for storage and search behaviour.

### CI — checks only

GitHub Actions runs quality gates; it does **not** deploy anything. Deployment is Docker Compose on the customer's server.

1. **CI** — `pnpm install --frozen-lockfile`, `turbo lint typecheck test build`, Postgres/Redis/MinIO services, Playwright job.
2. **Docker smoke** — `docker compose build` to prove the images still build; no registry push.
3. **Hygiene** — Renovate for dependency updates, `gitleaks` for secrets, Trivy for image scanning.

Deployment is documented as `docker compose build && docker compose up -d` plus `pnpm db:migrate`. No Kubernetes, Helm, GHCR, Dokploy or platform-specific deploy pipeline.

### Observability

- **Pino** structured logs with request/job IDs.
- API `/api/health` checks DB, Redis and S3; worker and AI services expose a heartbeat file/endpoint.
- Queue depth, failed jobs and AI throughput visible in Bull Board (admin-only).
- Sentry optional; can be disabled for customers who do not allow external telemetry.
- Audit log in Postgres for uploads, deletes, member changes, share actions and AI settings.
- No product analytics in v1; the audit log answers operational questions.

---

## 7. Deployment shape

```
Internet
   │
 Caddy
   ├── /api/* ── API (Hono) ── Postgres
   │                │
   └── /* ── Web (Next)
                    │
                    ├── S3 / MinIO (presigned uploads)
                    └── Redis ── worker (sharp/ffmpeg)
                               └── ai (SigLIP/CLIP, optional)
```

`docker-compose.yml` services:

- `web` — Next.js standalone image.
- `api` — Hono API, OpenAPI, Better Auth.
- `worker` — Node + ffmpeg image.
- `ai` — optional profile: local tagging model with a model-cache volume.
- `postgres` — persistent volume.
- `redis` — BullMQ and rate limits.
- `minio` — local S3; production swaps for R2/S3.
- `minio-init` — creates the bucket and lifecycle rules.
- `mailpit` — dev profile only.
- `caddy` — TLS, reverse proxy, `/api` routing.

This is the only supported deployment. No Kubernetes, Helm, serverless platform or managed deploy pipeline. A customer runs `docker compose up -d` on a server; upgrades are pull, migrate, restart.

Backups: nightly `pg_dump`, object-store versioning/lifecycle, documented restore drill. Trash purge runs as a worker job with a 30-day window.

---

## 8. What we deliberately avoid

- **Vercel-only features** (Blob, Cron, Image Optimization, Edge-only APIs) — the customer must be able to self-host.
- **Proxying uploads through Next.js or the API** — large videos would consume memory and time.
- **tRPC** — REST + OpenAPI is the better contract for mobile and future integrations. The generated client still gives the web app type safety.
- **Meilisearch/Typesense** — Postgres FTS is enough at 100k assets.
- **A service per domain** — three deployables plus optional AI is the right number; the API and workers share `packages/services`.
- **A package per folder** — split only when a boundary is real.
- **Storybook on day one** — add it when the design system has enough components to warrant a workshop.
- **Cloud AI by default** — local inference is the default; cloud providers are opt-in and never receive originals.

---

## 9. Alternatives considered

| Alternative | Why not now |
|---|---|
| **Nx** | Heavier; Turborepo covers three apps plus optional AI and shared packages. Revisit if the repo grows to many apps or needs generators. |
| **Bun workspaces** | Fast, but native `sharp`/ffmpeg and the Next.js ecosystem are safer on Node + pnpm. |
| **Yarn PnP** | Friction with Next.js and native modules; pnpm is more predictable. |
| **Prisma** | Good DX, but Drizzle gives direct SQL for FTS, generated columns, RLS and migrations. Either works; Drizzle fits this data model. |
| **tRPC** | Excellent for a TS-only web client, but mobile and future integrations need a language-agnostic contract. REST + OpenAPI is now a requirement. |
| **Fastify / NestJS** | Both are valid Node API frameworks. Hono is lighter, has first-class Zod OpenAPI and is easy to test; Fastify is the pick if the team wants a more traditional plugin stack. |
| **Python AI service** | Better for large VLMs/object detection later. For v1 zero-shot tagging, a Node/ONNX service keeps the stack single-language; the provider interface allows a Python service later. |
| **Clerk / Auth0** | Managed convenience, but self-hosting and per-customer deployments favor Better Auth. |
| **Vercel Blob / Cloudflare Images** | Managed processing is convenient, but self-host and cost control favor S3 + worker. |
| **pg-boss** | Avoids Redis, but BullMQ is stronger for video jobs and has Bull Board. Redis is already useful for rate limits. |
| **Temporal** | Overkill for thumbnails and video posters; adds operational weight. |
| **Astro / Remix** | Next.js is a better fit for the authenticated app + share pages + React ecosystem. |

---

## 10. Version policy

- Node 24 LTS, pnpm 10, TypeScript 5.9+.
- Next.js, React, Tailwind, Drizzle, Better Auth, Hono, BullMQ, Transformers.js and OpenAPI tooling on current stable; pin via pnpm catalog.
- Renovate opens grouped upgrade PRs; major upgrades are planned, not automatic.
- Commit the lockfile and Docker base image digests/tags used in production.
- Migrations are reviewed like code; destructive changes require a two-step deploy.

---

## 11. Immediate scaffold checklist

1. `pnpm-workspace.yaml`, root `package.json`, `turbo.json`, shared `tsconfig`.
2. `packages/config` with env schemas and ESLint/Prettier.
3. `packages/ui` with tokens, Tailwind preset and the first primitives.
4. `packages/db` with the initial schema and migration.
5. `apps/api` with Better Auth, `/api/v1`, OpenAPI spec and generated `packages/api-client`.
6. `apps/web` with the app shell, login, empty library and API client wiring.
7. `apps/worker` with a no-op media queue consumer and health heartbeat.
8. `apps/ai` with the provider interface and a stub provider; real model behind a profile.
9. `docker-compose.yml` with Postgres, Redis, MinIO, Mailpit, Caddy.
10. Seed script with a demo workspace, users, folders, tags and sample media.
11. CI: lint, typecheck, test, build, Docker smoke.
12. First end-to-end flow: invite → login → upload one image → thumbnail → AI suggestion (stub).
