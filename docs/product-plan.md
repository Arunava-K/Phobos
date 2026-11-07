# Phobos — Product & Technical Plan

**Status:** Draft 1.0 — core plan complete, awaiting review
**Working name:** Phobos (rename later)

**Decisions locked**

| Decision | Choice |
|---|---|
| Platform | Responsive web / PWA |
| Sharing access | Account-only; no public no-account links |
| Share audience | Internal staff; any workspace member can open a share |
| Sign-in | Email + password, invite-only |
| Language | French default, English available |
| Deployment | Customer's own server, Docker Compose only |
| Organization | One folder per asset + many tags |
| Scale target | 10k–100k assets per workspace |
| Package manager | pnpm workspaces + Turborepo |
| API | Dedicated `apps/api` (Hono + OpenAPI) for web and future mobile |
| AI tagging | Local-first, suggestion-based auto-tagging |

---

## 1. The product in one sentence

A private, company-wide media library where staff upload photos and videos, find them by folder, tag, place, date or search, auto-tag content with on-prem AI, and share a curated selection in seconds — Google Photos ease, WeTransfer share flow, scoped to a company workspace.

## 2. Two reference products, one product

This is not "WeTransfer with a gallery" and not "Google Photos with a share button". It is the combination of two behaviours, and both get real design and engineering weight. The concrete UI/UX pattern map is in [ux-spec.md §1.1](./ux-spec.md#11-reference-patterns--what-we-take-what-we-leave).

**Google Photos — the library half**

- A persistent, shared company library: upload, browse, organize, find.
- Timeline/grid, folders, tags, places, years, favourites, search.
- Content-based tag suggestions, review-first, without face grouping.
- Mobile is a first-class way to browse and upload, not a companion app.
- The library is the source of truth; every asset lives here.

**WeTransfer — the share half**

- A first-class outbound flow: select → curated link → expiry/download controls → recipient gallery → download all.
- Shares are managed, revocable and observable (views, downloads, expiry).
- The share page is a polished, branded experience, not a raw file list.
- A share is a curated window into the library, not a separate copy.

Daily use happens in the library. The share half is how a selection is presented and handed over. If either half feels like an afterthought, the product fails.

Because v1 is account-only, the WeTransfer flow is authenticated: the recipient signs in, must be a workspace member, and then opens the share. The ritual and UX stay; the access model changes.

So the product is a lightweight DAM for companies that do not want a DAM. The first customer is a tourism board; future customers are marketing teams, agencies, hotel groups, franchises, institutions — anyone with a shared brand media pool.

## 3. Assumptions to confirm

1. One company = one workspace. Every member with an account can see all media in that workspace.
2. Accounts are invite-only for the first customer; no public self-serve signup.
3. v1 is staff-only: no guest accounts and no external access. Shares are internal curated selections.
4. MVP media = images and videos. No audio-only, PDFs or design files yet.
5. Web-first, responsive enough to be the mobile experience (installable PWA). Native apps later if needed.
6. The product must be sellable later, so workspace isolation, branding and plan limits are architectural from day one — not features we bolt on.
7. Target library size is 10k–100k assets per workspace; typical video up to 2 GB; images up to 100 MP.
8. All media is visible to every workspace member. No per-folder confidentiality in v1.
9. Default workspace quota is 100 GB, configurable. Default share expiry is 7 days, downloads allowed.
10. Native mobile apps are on the roadmap, so the HTTP API is a first-class product from day one, not an afterthought.
11. AI tagging runs locally by default. No media leaves the customer's infrastructure unless they explicitly enable a cloud provider.
12. AI output is suggestions, not silent truth. Humans accept/reject; high-confidence auto-apply is opt-in. No face recognition in v1.
13. AI tagging is optional: the product works fully with manual tags when the AI service is disabled.

## 4. Users and roles

| Role | Can do |
|---|---|
| Owner | Everything, including workspace deletion and billing (later) |
| Admin | Manage members/invites, workspace settings, all media, all shares, trash |
| Contributor | Upload, edit metadata, organise, create shares, delete own uploads |
| Viewer | Browse, search, favourite, download (if allowed); no upload or edit |

The permission layer is a capability matrix, not scattered `if role === 'admin'` checks, so per-folder permissions can be added later without a rewrite.

## 5. MVP scope

### In

**Accounts & workspace**
- Invite-only sign-up, login, logout, password reset, email verification.
- Workspace onboarding: name, logo, accent colour.
- Members page: invite, change role, remove, resend invite.
- Roles above.

**Upload**
- Drag-and-drop and file picker, multiple files, retry.
- Direct-to-storage multipart uploads (large videos never pass through the app server).
- Per-file and overall progress; uploads survive navigation.
- Images: JPEG, PNG, WebP, AVIF, HEIC (converted).
- Videos: MP4, MOV, WebM; poster frame + browser-playable preview.
- Metadata extraction: dimensions, duration, capture date, camera, GPS.
- Thumbnail and preview generation; ThumbHash placeholder.
- Duplicate detection by checksum (warn, do not block).
- Post-upload batch panel: folder, tags, location, credit.
- AI tag suggestions enqueued after processing; video uses keyframes.

**Library**
- Sidebar: All media, Favourites, Active shares, folder tree, storage usage.
- Grid and list views; infinite scroll.
- Search across title, description, filename, location, credit, tags.
- Filters: type, folder, year, tag, uploader, place; sort by newest, oldest, capture date, name, size.
- Active filter chips, clear all, suggestions.
- Select multiple → download, move, edit tags, share, delete.
- Asset detail lightbox: large preview, metadata, tags, AI suggestions, download original/preview, favourite, move, delete.
- Create/rename/delete folders; move assets between folders.
- Tags: create on the fly, suggestions, rename/merge later.
- Tag review queue: accept/reject AI suggestions individually or in bulk.
- Favourites per user.
- Trash with 30-day retention and restore.

**AI tagging**
- Local-first zero-shot scene tagging (SigLIP/CLIP) against a curated taxonomy, with French and English labels.
- Suggestions carry confidence and source; they do not silently become tags.
- Accept/reject individually or in bulk; an optional high-confidence auto-apply threshold per workspace.
- Default tourism taxonomy: nature, mountain, hiking, forest, waterfall, beach, lagoon, mangrove, ocean, boat, snorkelling, wildlife, bird, heritage, market, event, portrait, food, architecture.
- Video: extract 3–5 keyframes, classify each, aggregate into video-level suggestions.
- Admin controls: enable/disable, provider, minimum confidence, auto-apply threshold, taxonomy editor.
- Privacy: local inference by default; no external calls. Cloud providers are opt-in and send renditions, never originals.
- Graceful degradation: manual tags work fully when AI is disabled.

**Sharing (internal, account-only)**
- Select assets → create a curated share.
- Options: title, short description, cover asset, expiry (never / 1 / 7 / 30 days / custom), allow downloads.
- Share page opens inside the app; the viewer must be signed in and be a workspace member.
- Curated gallery + lightbox, individual download, download all as zip.
- Active shares page: status, views, downloads, expiry, copy link, revoke.
- No public links, no passwords, no guest accounts in v1.
- The share model keeps an `access_mode` seam so public links or guest access can be added later without reshaping the data.

**Admin & operations**
- Workspace settings: name, logo, accent, default language.
- Tags & AI settings: enable, provider, confidence, auto-apply, taxonomy editor, backfill.
- Storage usage vs quota.
- Audit log: uploads, deletes, member changes, share create/revoke, AI settings changes.
- Trash management.
- Responsive layout with mobile bottom navigation and filter sheets.

**Foundations**
- French and English UI from day one (French default for this customer).
- Empty, loading, error and permission states.
- Versioned OpenAPI contract and generated TypeScript client for web and mobile.
- Seeded demo workspace with sample media and a default AI taxonomy.
- Docker Compose one-command local stack.
- Playwright coverage of the critical flows.

### Out (for now)

- Native iOS/Android apps (the API is ready for them).
- Public no-account share links, guest accounts, external partner access.
- Face recognition / people grouping.
- Generative captions and semantic (embedding) search.
- Approval workflows, rights management, licensing expiry.
- Asset versioning, comments, annotations.
- Real-time collaborative editing.
- Self-serve signup, billing, plan upgrades.
- SSO/SAML, custom domains, white-label email.
- Webhooks, CMS/Slack/Drive integrations.
- Website embeds, watermarking, analytics dashboards.
- Desktop sync client.

These are all sellable add-ons later; the architecture should not block them.

## 6. Key user flows

### 6.1 First-run
1. Admin receives invite → sets password → lands in empty workspace.
2. Uploads a first batch or invites the team.
3. Empty states point to the two actions that matter: **Import** and **Invite**.

### 6.2 Upload
1. Click **Importer** or drop files anywhere.
2. Files upload directly to object storage with progress.
3. Thumbnails appear as they finish processing; failures are retryable.
4. Batch panel prompts for folder, tags, location, credit.
5. New media is immediately visible to the whole workspace.

### 6.3 Find
1. Search or click a folder/tag/filter.
2. Results update with counts and active chips.
3. Open an asset, inspect metadata, favourite or select several.
4. Bulk actions: download, move, tag, share, delete.

### 6.4 Share (internal)
1. Select 12 assets → **Partager la sélection**.
2. Add a title, short description and cover; choose expiry and whether downloads are allowed.
3. Copy the link into the team chat or email.
4. A signed-in workspace member opens the curated gallery, browses, downloads one or all.
5. Owner sees the share under **Partages actifs**, can revoke it at any time.

### 6.5 Auto-tag
1. Upload finishes processing → an AI job is queued.
2. The local model scores the image, or several video keyframes, against the workspace taxonomy.
3. Suggestions appear in the asset panel and the review queue with a confidence band.
4. Contributor accepts or rejects; accepted labels become normal tags and are immediately searchable.
5. If auto-apply is enabled, high-confidence tags are added automatically and can still be removed.
6. Admin tunes provider, thresholds and taxonomy in **Réglages → Tags & IA**.

## 7. Information architecture

```
Workspace
├── Tous les médias
├── Mes favoris
├── Partages actifs
├── Suggestions (badge)
├── Dossiers
│   ├── Nature & randonnée
│   │   ├── Forêts & sentiers
│   │   ├── Cascades
│   │   ├── Points de vue
│   │   └── Mangroves
│   ├── Lagons & plages
│   ├── Faune & flore marine
│   ├── Culture & patrimoine
│   ├── Événements
│   └── Vidéos promotionnelles
├── Corbeille
└── Réglages
    ├── Espace de travail
    ├── Membres
    ├── Tags & IA
    ├── Stockage
    └── Journal d'activité
```

Assets live in **one folder** (file-system mental model) and carry **many tags** (cross-cutting). Albums/collections — an asset in several sets — are a later feature.

## 8. Data model

```
workspaces        id, name, slug, logo, accent, locale, quota_bytes, plan,
                  ai_enabled, ai_provider, ai_min_confidence,
                  ai_auto_apply_threshold, created_at
users             id, email, name, avatar, password_hash, email_verified_at
memberships       workspace_id, user_id, role, status
invitations       workspace_id, email, role, token_hash, expires_at, invited_by
folders           id, workspace_id, parent_id, name, position, created_by
assets            id, workspace_id, folder_id, uploaded_by, kind, status,
                  title, description, credit, location_name, lat, lng,
                  captured_at, camera, original_filename, mime_type, size_bytes,
                  width, height, duration_ms, checksum, thumbhash,
                  ai_status, ai_processed_at, ai_model,
                  original_key, created_at, deleted_at
asset_renditions  asset_id, variant, key, width, height, format, size_bytes
tags              id, workspace_id, name, slug, color
asset_tags        asset_id, tag_id, source (manual | ai | import), confidence
taxonomy_labels   id, workspace_id, key, label_fr, label_en, prompt_en,
                  category, threshold, active
tag_suggestions   id, workspace_id, asset_id, label_key, confidence, source,
                  model, status (pending | accepted | rejected),
                  reviewed_by, reviewed_at, created_at
favorites         user_id, asset_id
shares            id, workspace_id, created_by, public_id, access_mode,
                  title, description, cover_asset_id, expires_at,
                  allow_download, view_count, download_count,
                  revoked_at, created_at
share_items       share_id, asset_id, position
activity_events   id, workspace_id, actor_id, action, target_type, target_id,
                  metadata, created_at
```

Notes:
- Every domain table carries `workspace_id`; every query is scoped by it.
- Soft delete on assets (`deleted_at`) powers trash; a purge job removes originals and renditions after 30 days.
- Share URLs use a random `public_id` to avoid enumeration. Access still requires a signed-in workspace member.
- `shares.access_mode` defaults to `workspace`. A future `link` or `guests` mode can be added without reshaping the table.
- `assets.status`: `uploading → processing → ready | failed`, plus `trashed`.
- `assets.ai_status`: `pending → processing → ready | failed | disabled`.
- AI suggestions are separate from confirmed tags. Accepting one upserts the tag and creates an `asset_tags` row with `source = 'ai'` and its confidence.
- Suggestions reference a stable `taxonomy_labels.key`, so French/English labels can change without breaking history.
- Re-running AI on taxonomy/model change keeps the previous model version for audit.
- Renditions: `thumb` (~480w), `preview` (~1600w), `poster` for video. Originals are never modified.

## 9. Architecture

```
Web (Next.js) ─────┐
Mobile (later) ────┼── Caddy ── /api/* ── API (Hono) ── Postgres
                   │                          │
                   └── /* ────────────────────┤
                                              ├── S3 (presigned uploads)
                                              └── Redis ── worker (sharp/ffmpeg)
                                                         └── ai (SigLIP/CLIP)
```

**Stack**

| Concern | Choice | Why |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | Three deployables (web, api, worker), shared schema/domain/UI, room for future apps |
| Web | Next.js (App Router), TypeScript, React | UI + BFF; SSR for app and share pages |
| API | Hono + Zod OpenAPI on Node | One versioned API for web and future mobile; structured contract |
| UI | Tailwind CSS, shadcn/ui, Lucide | Fast, themeable, accessible primitives |
| DB | Postgres + Drizzle ORM | Relational fit, SQL control, easy self-host |
| Auth | Better Auth mounted in the API | Cookie sessions for web, bearer tokens for mobile, invites/2FA/OIDC path |
| Storage | S3-compatible (MinIO/R2/S3) | No vendor lock-in, presigned uploads, cheap egress on R2 |
| Jobs | BullMQ + Redis | Media, AI tagging, zip jobs, purge, email; retries and backpressure |
| Images | sharp + exifr + ThumbHash | Fast renditions, EXIF, autoorientation, placeholders |
| Video | ffmpeg worker | Poster + 720p H.264 preview; original kept |
| AI tagging | SigLIP/CLIP via Transformers.js/ONNX | Local-first zero-shot tagging against a curated taxonomy |
| Search | Postgres FTS + pg_trgm + unaccent | No extra service; good enough for 100k assets |
| Email | SMTP / Resend | Invites, password reset; Mailpit locally |
| Tests | Vitest + Playwright | Unit/integration + critical E2E |
| Deploy | Docker Compose only | Customer server, one command; no orchestration layer |

Full monorepo layout, package boundaries, task graph and alternatives: [tech-stack.md](./tech-stack.md).

**Why a dedicated API:** mobile apps are on the roadmap. A separate `apps/api` gives them a stable, versioned `/api/v1` contract, keeps OpenAPI documentation honest, and lets us scale or expose it independently. The Next.js app becomes UI + BFF; it calls the same API internally. Caddy routes `/api/*` to the API and everything else to the web app, so web auth stays same-origin. Mobile uses bearer tokens from Better Auth.

**Why direct-to-storage uploads:** video files are large; proxying them through the web or API server is slow, memory-hungry and expensive. Clients upload directly to S3 with short-lived presigned URLs. The API only signs and finalizes.

**Why separate worker and AI services:** image/video processing and model inference are CPU/memory-heavy and must not compete with HTTP requests. The media worker runs sharp/ffmpeg; the AI service loads the tagging model. Both can be disabled or scaled independently.

## 10. Multi-tenancy & sellability

- One codebase, two deployment shapes:
  - **Dedicated instance** for a customer that wants their own server.
  - **Hosted multi-workspace** for us to sell to many customers.
- Tenant boundary is `workspace_id`, enforced in a repository layer. Cross-workspace access returns 404, never 403 (no existence leaks).
- Branding is data, not code: workspace name, logo, accent colour, default locale, email sender. Rendered as CSS variables and React context.
- Plan limits are a single `entitlements` module (storage, seats, share expiry, AI quota, custom branding, SSO). Today one plan; billing later.
- No customer-specific strings in components; all copy goes through i18n.
- Share pages are the most polished surface: they carry the brand and are the moment recipients judge the product by.
- The versioned API is the integration surface: future mobile apps, customer systems and webhooks all use the same contract.
- AI tagging is configurable per workspace: local model by default, cloud provider as an opt-in add-on, taxonomy editable for each customer's domain.
- Post-MVP commercial layer: self-serve workspace creation, billing, SSO, custom domain, API keys/quotas, webhooks, super-admin panel.

## 11. Security & privacy

- Workspace-scoped sessions; every query scoped by `workspace_id`.
- Presigned URLs: 15-minute TTL; media never public.
- Share access requires a signed-in workspace member; random public IDs avoid enumeration; expiry and revocation are enforced server-side.
- Share pages show curated metadata only; GPS/EXIF is hidden by default.
- Validate uploads by magic bytes, not just MIME; enforce max size and pixel/duration limits.
- Strip dangerous metadata from renditions; originals downloadable only when permitted.
- CSRF protection on mutations; rate limits on auth, upload init and AI re-analysis.
- API: Zod validation on every endpoint, OpenAPI contract tests, bearer tokens for mobile, CORS allowlist, per-token quotas.
- AI: local inference by default; no media leaves the server. Cloud providers are opt-in per workspace and receive renditions only, with EXIF/GPS stripped.
- AI models and taxonomy versions are pinned and recorded per suggestion for audit. No face recognition in v1.
- Audit trail for destructive, sharing and AI settings actions.
- Optional ClamAV scan hook for self-hosted deployments.
- GDPR: workspace data export and hard delete; documented retention for trash, suggestions and logs.

## 12. Design direction

**Concept: calm library, bold share.** The two reference products map to two moods:

- **Google Photos → the library.** Quiet white/off-white surface, media-first grid, date-grouped timeline, prominent search, lightweight chrome, fast scrolling. Daily use should feel calm and effortless.
- **WeTransfer → the share.** A focused upload moment, a short share flow, and an editorial share page with a cover, display type and one obvious download action. The brand can be loud here because it is a presentation, not a workspace.

Keep the mockup's bones — light warm surface, charcoal ink, orange accent, 232px sidebar, dense but calm filters — but remove the card-box feel: thumbnails sit directly on the surface with metadata below, and hover adds only a subtle surface.

- Orange `#F4512C` as the default accent, tokenised per workspace.
- Type: **Archivo** for display/share headers; **Inter** for UI. No gradients, glassmorphism or generic SaaS purple.
- Library: date-grouped grid, sticky month headers, 4:3 thumbnails, checkbox on hover, duration badge, title + place/date + up to two tags. Selection bar replaces the filter bar: count, download, move, tags, share, clear.
- Asset detail: dark lightbox, media left, metadata right; keyboard arrows; mobile full-screen sheet with swipe gestures.
- AI suggestions: a separate review block with dashed chips and accept/reject; suggestions never look like confirmed tags.
- Upload: full-page drop target, bottom-right tray, per-file progress, processing placeholders, batch metadata panel.
- Share flow: 720px focused modal, live cover preview, one primary CTA, clear success state with copy link.
- Share page: editorial cover header, title, count, expiry, download-all, gallery + lightbox.
- Motion: 150–250ms, spring only for the selection bar and sheets; respect `prefers-reduced-motion`.
- Accessibility: full keyboard grid navigation, visible focus, labelled controls, contrast AA.

Borrow behaviour, not skin. No WeTransfer artwork or Google Photos layout cloning. The detailed screen behaviour is in [ux-spec.md](./ux-spec.md).

Before implementation, lock five surfaces as static prototypes: **library**, **asset detail**, **share page**, **mobile library**, **suggestions review**. Review, then build.

## 13. Build phases

Each phase ends in a runnable demo and a short verification pass.

**Phase 0 — Decisions & foundation**
Scaffold the monorepo (web, api, worker, ai), design tokens, Docker Compose (Postgres, MinIO, Redis, Mailpit), CI, seed script.

**Phase 1 — Identity, workspace & API**
Better Auth in the API, invites, roles, workspace onboarding, OpenAPI contract, app shell, permission matrix.

**Phase 2 — Upload & processing**
Presigned multipart upload, upload tray, worker pipeline, thumbnails, video posters, EXIF, duplicate warning, batch metadata panel.

**Phase 3 — Library & find**
Grid/list, folders, tags, search, filters, favourites, selection, bulk actions, asset detail, trash.

**Phase 4 — Sharing**
Share modal, internal share gallery, expiry/download controls, downloads and zip, active shares, revocation, view counts.

**Phase 5 — AI tagging**
Local SigLIP/CLIP provider, taxonomy seed and editor, image + video keyframe jobs, suggestion review queue, accept/reject, optional auto-apply, settings.

**Phase 6 — Admin, mobile & polish**
Members, usage, audit log, branding, mobile navigation/filter sheets, generated API client, i18n, empty/loading/error states, accessibility pass.

**Phase 7 — Harden & ship**
E2E suite, cross-tenant and API contract tests, security pass, backups, Docker Compose deploy docs, demo data, handover.

**Phase 8 — Commercial layer (post-MVP)**
Self-serve onboarding, plans/billing, SSO, custom domains, API keys/quotas, webhooks, super-admin.

## 14. Verification plan

Critical E2E flows:

1. Admin invites a member → member accepts → logs in → sees the shared library.
2. Contributor uploads an image and a video → both reach `ready` → thumbnails render.
3. Search by title, tag, place, year; combine filters; clear all.
4. Select multiple assets → move to folder → tag → download.
5. Create an expiring share → open the link as another signed-in member → see the curated gallery → download one and all → revoke → the link no longer opens. A signed-out visitor is sent to login; a non-member is denied.
6. Viewer cannot upload, edit or delete.
7. A user from workspace A cannot read workspace B's asset by ID or share public ID, through the API directly.
8. Trash → restore; trash → purge job removes storage objects.
9. Upload a hiking photo → AI suggestions include mountain/hiking/nature → accept one → it becomes filterable; reject another → it never becomes a tag.
10. Video upload → keyframes analysed → video-level suggestions appear; AI disabled → upload and manual tagging still work.
11. Mobile-style API flow: bearer login → list assets → create share → download URL, validated against the OpenAPI schema.
12. AI provider is local by default; verify no outbound network request is made when AI is enabled.

Plus unit tests for permissions, share access/expiry, quota checks, upload validation, taxonomy mapping and suggestion acceptance.

## 15. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Video processing cost/complexity | Only poster + 720p preview in MVP; originals kept; queue with retries |
| Large libraries slow the grid | Virtualised grid, keyset pagination, CDN, small thumbs |
| HEIC/HEVC uploads from iPhones | Convert at processing; test with real iPhone files |
| Cross-tenant data leak | Repository scoping + cross-tenant E2E tests; RLS as later hardening |
| Storage cost | Quotas, lifecycle rules, trash purge, R2 zero egress |
| Self-host vs cloud drift | S3-compatible abstraction; Docker as the reference deployment |
| Customer expects WeTransfer-style external sharing | State the v1 limitation clearly; keep the `access_mode` seam; guest accounts/public links are a commercial add-on |
| AI tag quality (false positives/negatives) | Suggestions only by default, curated taxonomy, confidence thresholds, human review, feedback stored |
| AI compute/hardware | CPU baseline with a separate optional AI service; GPU optional; batch jobs; disable per workspace |
| AI privacy concerns | Local inference default, no external calls; cloud provider opt-in, renditions only, EXIF stripped |
| Mobile API contract drift | OpenAPI schema as source of truth, generated client, contract tests in CI |
| Compose is single-node | Document limits; backups and health checks; offer a managed/multi-node deployment later if a customer needs HA |
| Scope creep toward full DAM | Explicit out-of-scope list; ship the MVP flows |

## 16. Decisions & remaining assumptions

| # | Decision | Status |
|---|---|---|
| 1 | Platform | Decided: responsive web / PWA |
| 2 | Sign-in | Decided: email + password, invite-only |
| 3 | Language | Decided: French default, English available |
| 4 | Deployment | Decided: Docker Compose only |
| 5 | Share audience | Decided: internal staff, any workspace member |
| 6 | External sharing | Decided: out of v1; `access_mode` seam kept |
| 7 | Library scale | Decided: design for 10k–100k assets |
| 8 | Folder model | Decided: one folder per asset + many tags |
| 9 | Confidentiality | Assumed: no per-folder restrictions in v1 |
| 10 | Quota | Proposed: 100 GB default, configurable |
| 11 | Share defaults | Proposed: 7-day expiry, downloads allowed |
| 12 | API | Decided: dedicated `apps/api`, OpenAPI, web + mobile |
| 13 | AI tagging | Decided: local-first, suggestions, optional auto-apply |
| 14 | Package manager | Decided: pnpm + Turborepo |
| 15 | AI hardware baseline | Proposed: CPU, optional GPU profile |

## 17. Immediate next step

Plan is complete. Next:

1. Scaffold the monorepo and Docker Compose stack.
2. Build the API skeleton, auth, workspace and app shell.
3. Upload one image end to end: presign → upload → worker → thumbnail → library.
4. Add the AI tagging provider interface and a seeded taxonomy.
5. Lock the UI with the four static prototypes before polishing screens.
