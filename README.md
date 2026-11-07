# Phobos

A shared media library for teams: upload photos and videos, organize them by folder, tag and place, find them fast, auto-tag them with local AI, and share a curated selection with colleagues.

Built as a self-hostable monorepo: web app, REST API, media worker, optional AI worker, Postgres, Redis and S3-compatible storage. Docker Compose is the only deployment target.

## Demo

- Web: **http://localhost:3000**
- API: **http://localhost:3001**
- API health: **http://localhost:3001/api/health**
- OpenAPI: **http://localhost:3001/api/openapi.json**
- Queue health: **http://localhost:3001/api/admin/queues** (signed-in admin)
- Mailpit: **http://localhost:8025**

Demo accounts (seeded):

| Role | Email | Password |
|---|---|---|
| Owner | `admin@phobos.local` | `password123` |
| Contributor | `lea@phobos.local` | `password123` |
| Viewer | `viewer@phobos.local` | `password123` |

The seed creates the **Mayotte Tourisme** workspace, 13 sample media files, folders, tags, AI suggestions and one active share.

## Stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Web | Next.js 16 App Router, React 19, Tailwind CSS v4 |
| API | Hono on Node, Zod, Better Auth, OpenAPI |
| Database | Postgres 17 + Drizzle ORM |
| Jobs | BullMQ + Redis |
| Media | sharp, ffmpeg/ffprobe, exifr, ThumbHash |
| AI | Local CLIP embeddings via Transformers.js/ONNX |
| Storage | Local filesystem or S3-compatible (MinIO/R2/S3) |
| Tests | Vitest + Playwright |
| Deploy | Docker Compose + Caddy |

## Repository layout

```
apps/
  web/          Next.js UI
  api/          Hono REST API, auth, OpenAPI
  worker/       media processing, email, maintenance
  ai/           local CLIP tagging worker
packages/
  db/           Drizzle schema, migrations
  auth/         Better Auth config
  core/         roles, permissions, DTOs, taxonomy
  services/     domain use-cases
  storage/      local + S3 drivers
  media/        image/video processing
  ai/           tagging provider interface + local CLIP
  jobs/         BullMQ queues
  api-client/   typed API client
  ui/           design system primitives
  i18n/         French/English messages
  email/        SMTP templates
  config/       env validation
  testing/      test helpers
e2e/            Playwright tests
scripts/        seed script
seed/           sample media + manifest
docs/           product, UX and tech docs
```

## Local development

Prerequisites: Node 24, pnpm 10, Docker with Compose, ffmpeg.

```bash
pnpm install
cp .env.example .env

# Infrastructure
docker compose up -d postgres redis mailpit

# Database
pnpm db:migrate
pnpm db:seed

# All apps (web, api, worker, ai)
pnpm dev
```

Then open **http://localhost:3000** and sign in with `admin@phobos.local` / `password123`.

Individual apps:

```bash
pnpm dev:web
pnpm dev:api
pnpm dev:worker
pnpm dev:ai
```

### AI tagging

The seed defaults to the **stub** provider so the first run is fast. To use real content-based tagging:

1. Set `AI_PROVIDER=local` in `.env`.
2. In the app, go to **Réglages → Tags & IA**, choose **Local — SigLIP/CLIP**, and save.
3. Start `pnpm dev:ai`.
4. Click **Analyser les médias existants**.

The first local run downloads the CLIP model into `AI_CACHE_DIR` (`.data/models`). It produces multiple content tags per image, e.g. a hiking photo → `randonnée`, `montagne`, `nature`. Suggestions are review-first; auto-apply is opt-in.

If AI is disabled, manual tags and the rest of the product keep working.

### Storage

`STORAGE_DRIVER=local` is the default and writes to `.data/storage`. To use MinIO/S3:

```env
STORAGE_DRIVER=s3
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=phobos
S3_ACCESS_KEY_ID=phobos
S3_SECRET_ACCESS_KEY=phobos-secret
S3_FORCE_PATH_STYLE=true
```

Then start MinIO: `docker compose up -d minio minio-init`.

With S3 configured, the browser requests a presigned PUT URL and uploads directly to the bucket, then the API verifies the object and queues processing. With local storage the same client falls back to a multipart upload through the API.

## Tests

```bash
pnpm typecheck     # all packages
pnpm test          # unit tests
pnpm build         # web + api + worker + ai builds
pnpm test:e2e      # Playwright; requires the local stack running
```

The Playwright suite covers login, library browsing/search, multi-select bulk actions, AI suggestion acceptance, viewer permissions, and share creation/open/revocation.

## Docker Compose

```bash
cp .env.example .env
docker compose build
docker compose up -d
pnpm db:migrate     # run against the Compose Postgres
```

Services: `postgres`, `redis`, `minio`, `minio-init`, `mailpit` (dev), `api`, `web`, `worker`, `ai` (profile `ai`), `caddy`.

The API image ships a self-contained CJS bundle. The worker image includes ffmpeg. The AI worker is optional and uses the `ai` profile:

```bash
docker compose --profile ai up -d
```

## Product scope

Implemented:

- Invite-only workspaces with Owner / Admin / Contributor / Viewer roles.
- Email/password auth, sessions, invitations, password reset plumbing.
- Upload, thumbnail/preview generation, video posters and preview transcodes, EXIF, ThumbHash.
- Folder tree, tags, places, dates, full-text search, filters, favourites, trash.
- Bulk select, download, move, tag, delete, share.
- Internal curated shares with expiry, download controls, active shares and revocation.
- Local-first AI tagging with a curated FR/EN taxonomy, review queue, auto-apply threshold and settings.
- Workspace settings, members, storage usage, activity log.
- French UI, English strings available.

Deliberately not in v1: native mobile apps, public no-account share links, guest accounts, face recognition, billing, SSO, custom domains, webhooks.

## Notes

- Share links are **internal**: the recipient must be signed in and be a member of the workspace.
- Media is workspace-scoped; every service receives a workspace context and cross-tenant access is rejected.
- The `docker compose build` path is the reference deployment; no Kubernetes/Helm/CI deploy system is included.
