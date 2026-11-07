# Phobos — UX Spec v1

**Status:** Draft 1.0 — for review before prototypes
**Companion to:** [product-plan.md](./product-plan.md)
**Default locale:** French (`fr`), English (`en`) available

---

## 1. Design principles

1. **Media first.** The grid is the hero. Chrome recedes; thumbnails carry the page.
2. **Calm density.** A lot of controls, but one visual hierarchy: search → filter → grid.
3. **One primary action per screen.** Import in the library, create in the share modal, unlock in auth.
4. **Find, don't hunt.** Search is always visible; active filters are always legible; clearing is one click.
5. **Mobile is the same library.** Not a reduced app: same media, same actions, adapted layout.
6. **The share page is a product surface.** It should feel deliberate, branded and safe — not an afterthought.
7. **French-first copy.** Write French as the source language; English is a translation, not the reverse.
8. **No generic SaaS decoration.** No gradients, glass, purple, oversized empty-state illustrations or fake metrics.
9. **Borrow behaviour, not skin.** We take interaction patterns and principles from WeTransfer and Google Photos; we do not copy their layouts, artwork or brand identity.

---

## 1.1 Reference patterns — what we take, what we leave

| Surface | From WeTransfer | From Google Photos |
|---|---|---|
| Upload | Full-page drop target, one obvious action, clear progress, human error copy | Background upload, processing placeholders, uploads continue while browsing |
| Library | Restraint: the media is the interface | Date-grouped, media-first grid; calm chrome; fast scroll |
| Search | — | Prominent search, recent searches, quick places/tags/years, filter chips |
| Selection | One primary action: Share | Checkbox selection, shift-click ranges, top action bar, mobile bottom bar |
| Detail | Clean download/share actions | Dark lightbox, info panel, keyboard and swipe navigation |
| Share creation | Focused flow, cover, expiry, one primary CTA, clear success state | — |
| Share page | Editorial header, cover, bold title, download-all | Gallery grid + lightbox |
| AI tags | — | Content-based tags (places, things, scenes), but review-first and no faces |
| Mobile | Focused single-purpose flows | Bottom navigation, full-screen viewer, gestures |
| Tone | Human, concise, confident | Neutral, helpful, no clutter |

**Deliberately left behind:** anonymous transfer, email delivery, password links, “Memories”, face grouping, automatic albums, art backgrounds inside the app, and any exact brand styling.

**Design concept: calm library, bold share.** The library stays quiet — white, media, minimal chrome. The share surface gets the editorial confidence of WeTransfer: a cover, display type, brand accent. That gives the product one memorable moment without making daily browsing loud.

---

## 2. App shell

```
┌────────────────────┬─────────────────────────────────────────────────────────┐
│  Phobos            │  [ Search…                          ]  [ Importer ]  (AR) │
│                    ├─────────────────────────────────────────────────────────┤
│  Tous les médias   │  Fil d'Ariane                                          │
│  Mes favoris       │  Titre de la vue                        1 248 médias     │
│  Partages actifs   │  [Type] [Lieu] [Année] [Tags] [Tri]        [grille|liste]│
│                    │                                                         │
│  DOSSIERS          │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐            │
│  ▾ Nature…   128   │  │        │ │        │ │        │ │        │            │
│    Forêts     42   │  └────────┘ └────────┘ └────────┘ └────────┘            │
│    Cascades   18   │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐            │
│    …               │  │        │ │        │ │        │ │        │            │
│                    │  └────────┘ └────────┘ └────────┘ └────────┘            │
│  ─────────────     │                                                         │
│  Stockage  34 %    │                                                         │
│  Réglages          │                                                         │
└────────────────────┴─────────────────────────────────────────────────────────┘
```

**Sidebar** — 232px fixed, white surface, 1px right border.

- Brand / workspace logo at top, 56px block.
- Primary nav: Tous les médias, Mes favoris, Partages actifs, Suggestions (count badge when pending).
- Folder tree: nested, chevrons, per-folder counts, hover action menu (`…`), “Nouveau dossier”.
- Bottom: storage meter (`34 % de 100 Go`), link to Réglages, user avatar.
- At <1280px collapse to a 64px icon rail with tooltips.
- At <900px becomes an off-canvas drawer behind a hamburger.

**Top bar** — 64px, sticky, white, bottom border.

- Search input, max 520px, placeholder “Rechercher un média, un lieu, un tag…”.
- Keyboard: `/` or `⌘K` focuses search; `Esc` clears.
- Primary button **Importer** with upload icon; opens file picker and upload tray.
- Avatar menu: profile, language (`Français` / `English`), sign out.
- On mobile: search collapses to an icon that expands full-width; Importer becomes a `+` action in the bottom bar.

**Content area** — warm off-white (`--surface-sunken`), max-width none, 24–32px padding.

**Selection bar** — replaces the filter bar when ≥1 item is selected. Sticky under the top bar.

```
[✓] 12 sélectionnés    Télécharger   Déplacer   Modifier les tags   Partager   Supprimer    Tout désélectionner
```

- Count on the left, actions in the middle, clear on the right.
- **Partager** is the primary orange action.
- On mobile: floating bottom bar with count, Partager, and a `…` sheet for the rest.

---

## 3. Screen map

| Route | Screen | Auth |
|---|---|---|
| `/login` | Connexion | public |
| `/forgot-password` | Mot de passe oublié | public |
| `/reset-password` | Nouveau mot de passe | public |
| `/invite/[token]` | Accepter une invitation | public |
| `/` → `/library` | Tous les médias | member |
| `/favorites` | Mes favoris | member |
| `/folders/[id]` | Dossier | member |
| `/shares` | Partages actifs | member |
| `/suggestions` | Suggestions de tags | member |
| `/trash` | Corbeille | member |
| `/assets/[id]` | Détail média (overlay/route) | member |
| `/s/[publicId]` | Partage interne | member |
| `/settings/workspace` | Espace de travail | admin |
| `/settings/members` | Membres | admin |
| `/settings/tags-ai` | Tags & IA | admin |
| `/settings/storage` | Stockage | admin |
| `/settings/activity` | Journal d'activité | admin |

---

## 4. Library screen

### 4.1 Header

- Breadcrumb: `Tous les médias` / `Dossiers` / `Nature & randonnée` / `Forêts & sentiers`.
- Title, 24px semibold.
- Count: `1 248 médias`, 13px muted.
- Optional one-line description for folders (editable by admin later).
- **Tous les médias is grouped by capture month** with sticky headers (`Novembre 2026`, `Octobre 2026`) and a count per group. Folder views are flat by default; a `Grouper par date` option in the sort menu enables the same grouping there.

### 4.2 Search and filter bar

**Search panel.** Focusing search opens a popover with recent searches, top places, top tags, years, and matching suggestions. `↵` opens full results; `Esc` closes. Search is debounced 250ms and covers title, description, filename, place, credit and tags.

**Filter pills**, 36px height, white surface, border, 8px radius:

- **Type** — Tous / Photos / Vidéos.
- **Lieu** — searchable list of existing location values; “Non renseigné”.
- **Année** — 2026, 2025, …; “Non daté”.
- **Tags** — multi-select with search; selected tags appear as chips. Includes manual tags and accepted AI tags; pending suggestions are not filterable until accepted.
- **Tri** — Plus récents / Plus anciens / Date de prise de vue / Nom / Taille.
- View toggle: grid / list, 32px icon buttons.

Below, active filter row:

```
Tag actif : randonnée  ×      Suggestions : forêt   cascade   point de vue   lagon   mangrove      Effacer les filtres
```

- Suggestions come from co-occurring tags, then popular tags.
- “Effacer les filtres” clears all filters but keeps search? **Clear all, including search**; the search field clears too.
- Result count updates live; grid shows skeleton rows while loading.

### 4.3 Grid

- Container: `display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 20px 16px;`.
- Tile: media-first. Thumbnail with 10px radius, 4:3, `object-fit: cover`; metadata sits below on the sunken surface with no card box by default. Hover/focus adds a subtle white surface and border around the whole tile. The library stays quiet; the images carry the colour.
- Checkbox: top-left, 28px, visible on hover and whenever selection mode is active; always visible on touch.
- Duration badge: bottom-right, dark translucent pill, `1:42`.
- Favourite: top-right heart, visible on hover/focus.
- Body: title 14px/500, one line ellipsis; meta 12px muted: `Photo · Centre · 2025`; tags: up to 2 pills, `+2` overflow.
- Missing metadata: `Lieu à renseigner` in muted italic.
- Hover: border darkens, thumbnail scales to 1.015, 150ms ease-out. No lift shadow.
- Focus: 2px accent ring, keyboard navigable with arrow keys.
- Click: opens detail. Checkbox click: selects without opening.
- Selection: accent ring and tint, checked box. `Shift`+click extends the range, `⌘/Ctrl+A` selects the current page, `Esc` clears. The count is announced via `aria-live`.
- Date headers in **Tous les médias** are sticky and show the month plus a count; scrolling stays smooth with 10k+ assets.

### 4.4 List view

Columns: checkbox, 48px thumb, title, type, folder, place, date, size, uploader, `…`. Rows 56px, hover surface, sticky header. Same selection model.

### 4.5 Empty states

| Context | Copy | Action |
|---|---|---|
| Empty library | **Votre photothèque est vide.** Importez vos premières photos et vidéos pour commencer. | Importer |
| Empty folder | **Ce dossier est vide.** Glissez des médias ici ou importez un nouveau lot. | Importer dans ce dossier |
| No results | **Aucun média ne correspond.** Essayez un autre mot-clé ou effacez les filtres. | Effacer les filtres |
| No favourites | **Aucun favori pour l'instant.** Cliquez sur le cœur d'un média pour le retrouver ici. | Parcourir les médias |
| No shares | **Aucun partage actif.** Sélectionnez des médias et créez votre premier partage. | Parcourir les médias |

### 4.6 Loading & errors

- Initial load: 12 skeleton cards with a soft shimmer; sidebar counts as skeletons.
- Pagination: 48 items per page, infinite scroll with a sentinel; “Charger plus” fallback for keyboard.
- Error: inline panel with retry, not a toast only.
- Offline: banner “Connexion perdue. Les médias déjà chargés restent disponibles.”

---

## 5. Upload

### 5.1 Entry points

- **Importer** button in the top bar.
- Drag files anywhere in the content area; full-page dashed overlay with “Déposez vos fichiers ici”.
- Folder context menu: “Importer dans ce dossier”.
- Mobile: file input with `accept="image/*,video/*"` and `capture` optional.
- **Empty library:** the content area becomes one large drop target — `Glissez vos fichiers ici` with a secondary `Parcourir les fichiers` button. This is the WeTransfer moment, used once per workspace.

### 5.2 Upload tray

- 380px panel, bottom-right, 16px from edges; white, 12px radius, shadow.
- Header: `Import en cours` + overall percentage + minimize/close.
- Rows: 40px thumbnail (or file icon), filename, size, per-file progress, cancel/retry.
- States: `En attente`, `Envoi 42 %`, `Traitement…`, `Analyse…`, `Prêt`, `Échec`.
- Uploads continue across navigation; closing the tray keeps a collapsed pill `3 imports · 68 %`.
- On completion, the tray shows `12 médias importés` with **Ajouter des détails** and **Voir les médias**.
- Errors: human copy (`Fichier trop volumineux`, `Format non pris en charge`, `Connexion interrompue — réessayer`), never raw codes.

### 5.3 Batch metadata panel

After upload, a 480px panel (or sheet on mobile):

- Dossier — select, defaults to current folder.
- Tags — typeahead, create on Enter.
- Lieu — typeahead from existing places, free text allowed.
- Crédit — free text.
- “Appliquer à tous” primary; “Plus tard” secondary.
- If files have EXIF date/GPS, show a note: `Date de prise de vue détectée sur 8 fichiers`.

### 5.4 Rules

- Accepted: JPEG, PNG, WebP, AVIF, HEIC, MP4, MOV, WebM.
- Max file: 2 GB; max image: 100 MP; max video: 30 min.
- Duplicate checksum: `Ce fichier existe déjà dans la photothèque.` with “Importer quand même” / “Ignorer”.
- Upload is resumable; network loss does not restart completed parts.
- Processing placeholder uses ThumbHash, not a spinner on a gray box.

---

## 6. Asset detail

### 6.1 Layout

- Desktop: full-screen overlay, near-black backdrop (`rgba(10,14,20,.82)`).
- Media left/full, metadata panel right 360px, white.
- On mobile: full-screen media, metadata in a draggable bottom sheet.

### 6.2 Content

**Media area**
- Contain-fit image or video player; poster shown before play.
- Arrows left/right, `←`/`→`; `Esc` closes; `F` favourites; `D` downloads.
- Counter `12 / 48` at the bottom center.
- Video controls: play/pause, scrub, mute, fullscreen.

**Metadata panel**
- Title (editable inline for contributors).
- Description (editable, 3-line clamp with expand).
- Tags: pills with `×`; “Ajouter un tag” typeahead.
- **Tags suggérés:** a distinct block below confirmed tags. Each suggestion has the label, a confidence band (`Suggestion forte` / `Suggestion`), and Accepter / Rejeter. A `Tout accepter` action accepts the visible set. Suggestions use a dashed border and muted accent; they never look applied until accepted.
- AI state in the panel: `Analyse du contenu…` while processing, a retry action on failure, and no block at all when AI is disabled.
- Lieu: text + map link if GPS; “Non renseigné”.
- Date de prise de vue; fallback to upload date with a subtle label.
- Crédit / photographe.
- Details: type, dimensions, duration, size, filename, uploaded by, uploaded at, camera.
- Actions: Télécharger (dropdown: original / preview), Partager, Déplacer, Favori, Supprimer.
- Admin/owner sees “Supprimer définitivement” only in trash.

### 6.3 Behaviour

- Changes save optimistically; a small “Enregistré” confirmation, not a modal.
- Editing tags updates the library card immediately.
- Deleting moves to trash with a 5-second undo toast: `Média déplacé dans la corbeille. Annuler`.
- Share opens the share modal with this asset preselected.
- Download original respects role permissions; viewer can download if workspace allows.

---

## 7. Share flow

### 7.1 Create share modal

Triggered by **Partager la sélection** in the selection bar, or **Partager** in asset detail.

- Desktop: 720px modal, two columns — form left, live cover preview right. Mobile: full-screen sheet.
- Keep the flow short: title, expiry, downloads. Description and cover are optional. One primary CTA: **Créer le partage**.

```
Créer un partage
────────────────────────────────────────
12 médias sélectionnés          [cover thumbnails]

Titre          [ Randonnée à Mayotte                 ]
Description    [ Sélection pour l'office de tourisme… ]
Couverture     [ choose from selection ]

Expiration     ( ) 7 jours  ( ) 30 jours  ( ) Jamais  ( ) Date…
Téléchargements [✓] Autoriser le téléchargement des fichiers

[ Annuler ]                         [ Créer le partage ]
```

- Title default: `Sélection du 7 novembre` (localized).
- Cover default: first selected asset; clicking opens a cover picker.
- Expiry default: 7 days.
- Downloads default: on.
- Validation: title 1–80 chars; description 0–500.
- On submit: create, then success state:

```
Partage créé
phobos.local/s/8f3k2m9q
[ Copier le lien ]   [ Voir le partage ]
Expire le 14 novembre 2026 · Téléchargements autorisés
```

- Copy uses the Clipboard API; fallback selects the field.
- “Voir le partage” navigates to the share page.
- No email sending in v1; copy the link into the team chat or email.

### 7.2 Share page

```
┌────────────────────────────────────────────────────────────────────┐
│ [logo] Mayotte Tourisme                         [Télécharger tout] │
│ Randonnée à Mayotte                                                │
│ 12 médias · Partagé par Camille · Expire le 14 nov. 2026           │
├────────────────────────────────────────────────────────────────────┤
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                       │
│  │        │ │        │ │        │ │        │                       │
│  └────────┘ └────────┘ └────────┘ └────────┘                       │
└────────────────────────────────────────────────────────────────────┘
```

- Same grid/card language as the library, but read-only: no checkboxes, no edit actions.
- **Editorial header:** a 21:9 cover (the chosen cover or first asset), workspace logo, display-size title, description, count, expiry. This is the one place where the brand can be loud; the gallery below returns to calm.
- `Télécharger tout` shows zip progress in place, then a toast with the file; if > 2 GB or > 100 files, explain and offer per-file downloads with a clear message.
- Lightbox with arrows and individual download.
- Show expiry and download permission; no other metadata unless enabled (GPS hidden by default).
- Signed-out visitor: redirect to `/login?next=/s/[publicId]`; after login, return to the share.
- Non-member: 404 page, not a permission error (no existence leak).
- Expired/revoked: dedicated state, `Ce partage n'est plus disponible.` with a contact hint.
- View increments once per signed-in viewer per 24h; no invasive tracking.

### 7.3 Active shares

List/table:

| Cover | Title | Médias | Créé par | Créé le | Expire | Vues | Téléch. | Statut | Actions |
|---|---|---|---|---|---|---|---|---|---|

- Status: `Actif`, `Expiré`, `Révoqué`.
- Actions: copy link, open, revoke (confirm dialog).
- Filters: Tous / Actifs / Expirés / Révoqués.
- Empty state: “Aucun partage actif.”
- Revoke dialog: `Révoquer ce partage ? Le lien ne fonctionnera plus pour personne.` Confirm in accent-danger.
- Expired shares remain listed for 30 days, then archived (still revocable).

### 7.4 Tag suggestions review

- Route `/suggestions`, with a pending count badge in the sidebar.
- Header: **Suggestions de tags**, count, one-line explanation: `L'IA propose des tags à partir du contenu. Vous gardez le dernier mot.`
- Grid of assets with pending suggestions. Each card shows the thumbnail, up to three suggested labels, confidence band, and Accepter / Rejeter.
- Bulk selection: Accepter, Rejeter, Réanalyser.
- Filters: type, folder, confidence, label, source, date.
- Accepting immediately updates the asset's confirmed tags and search. Rejecting records feedback and hides the suggestion.
- Empty state: **Aucune suggestion en attente.**
- AI disabled: **L'IA n'est pas activée.** with a link to Réglages → Tags & IA for admins.
- Failure state per asset: **Analyse impossible.** with Réessayer.

---

## 8. Settings

### 8.1 Workspace

- Nom, logo (PNG/SVG, max 512px), couleur d'accent (presets + hex), langue par défaut.
- Live preview of the sidebar brand and share header.
- Save bar appears only when dirty.

### 8.2 Members

- Table: avatar, name, email, role, status (Actif / Invité / Suspendu), last active.
- Invite dialog: email, role, optional message.
- Role change: inline select, confirmation for Owner/Admin.
- Remove: confirm; their uploads stay in the library.
- Pending invites: resend, revoke.

### 8.3 Tags & IA

- Enable/disable AI tagging. When off, suggestions disappear and no AI jobs are queued.
- Provider: **Local (default)**, **OpenAI**, **Google Vision**, **Disabled**. Cloud options show a data-policy warning and require explicit confirmation.
- Minimum confidence for showing a suggestion; auto-apply threshold (off by default, clearly marked as risky).
- Taxonomy table: category, key, French label, English label, prompt, threshold, active. Add/edit/deactivate; reset to the default tourism taxonomy.
- Backfill: **Analyser les médias existants** with an estimated asset count, queue progress and cancel.
- Usage: images analysed, suggestions accepted/rejected, model version, last run.
- Model changes re-run suggestions; local mode sends nothing outside the server.

### 8.4 Storage

- Usage bar: used / quota; breakdown by photos, videos, trash.
- Largest folders/assets table (helps cleanup).
- Quota editable by platform admin only, not workspace admin (v1).

### 8.5 Activity

- Reverse-chronological list: actor, action, target, time.
- Actions: upload, delete, restore, move, tag change, share create/revoke, member invite/role change, AI settings change.
- Filter by actor and action; no export in v1.

---

## 9. Mobile

- Bottom navigation: **Recherche**, **Dossiers**, **Partages**, **Compte**.
- Suggestions are reachable from a badge in the library header and from the Compte menu; no fifth tab.
- Top bar: workspace name/logo, search icon, `+` import.
- Library: 2-column grid (min 160px), 12px gap, 4:3 cards, title 13px, meta hidden if tight.
- Filters in a bottom sheet with “Appliquer” and a count preview.
- Selection: bottom action bar; `Partager` primary, `…` opens download/move/tag/delete.
- Asset detail: full-screen media, metadata sheet at 40% with drag handle; swipe left/right between assets, swipe down to close, pinch to zoom.
- Share page: single column, sticky download button, lightbox; swipe between media and down to dismiss.
- Upload: full-width bottom sheet; camera roll picker; progress persists.
- Touch targets ≥44px; no hover-only actions.

---

## 10. States & edge cases

| Situation | Behaviour |
|---|---|
| Slow thumbnail | ThumbHash + skeleton, never a blank white box |
| Processing video | Poster + `Traitement…` badge; actions disabled with explanation |
| Failed processing | Card with retry; error detail in detail panel |
| AI analysing | `Analyse…` badge; manual tags remain usable |
| AI no suggestions | `Aucune suggestion pour ce média.` not an error |
| AI disabled | No suggestion block; settings link for admins |
| AI provider failure | Retry action, queue retries, no blocking of upload or browsing |
| Suggestion accepted | Becomes a normal tag immediately; toast + undo removes it |
| Suggestion rejected | Card leaves the review queue; feedback recorded |
| Upload interrupted | Resume from last part; toast with retry |
| Duplicate file | Warning with “Importer quand même” |
| No permission | Hide action; if reached by URL, 404 |
| Expired share | Dedicated page, no media requests |
| Revoked share | Same as expired, copy mentions revocation |
| Deleted asset in a share | Removed from share; share count updates; no broken tile |
| Empty folder | Folder-specific empty state |
| Storage quota reached | Upload blocked with usage explanation and admin contact |
| Session expired | Re-auth in a modal, preserve current route and selection |
| Reduced motion | No thumbnail scale, no spring, fades only |

---

## 11. Component inventory

**Primitives:** Button (primary/secondary/ghost/danger), IconButton, Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, Dialog, Sheet, Popover, DropdownMenu, Tooltip, Tabs, Badge, Avatar, Progress, Skeleton, Toast, EmptyState, Breadcrumb, Pagination/InfiniteSentinel.

**Media:** MediaCard, MediaGrid, MediaList, MediaLightbox, VideoPlayer, DurationBadge, ThumbhashImage, UploadTray, UploadRow, CoverPicker, TagInput, TagPill, FilterPill, FilterBar, SelectionBar, ShareCard, ShareTable, StorageMeter, FolderTree, FolderRow, MemberTable, ActivityRow, SharePageHeader, ExpiredShareState.

**AI:** TagSuggestionList, SuggestionChip, ConfidenceBadge, SuggestionReviewCard, SuggestionReviewGrid, TaxonomyTable, AiSettingsForm, AiStatusBadge, AiUsagePanel.

**Layout:** AppShell, Sidebar, Topbar, PageHeader, SettingsLayout, MobileNav.

All components use tokens; no hard-coded colors. All interactive components have focus, hover, active, disabled and loading states.

---

## 12. Design tokens

```css
--surface: #ffffff;
--surface-sunken: #f6f5f2;
--surface-raised: #ffffff;
--ink: #14202b;
--ink-muted: #667085;
--ink-subtle: #98a2b3;
--border: #e6e3de;
--border-strong: #d0ccc5;
--accent: #f4512c;
--accent-hover: #d94522;
--accent-soft: #fdeee9;
--success: #12805c;
--warning: #b54708;
--danger: #c4320a;
--radius-sm: 8px;
--radius-md: 12px;
--radius-lg: 16px;
--shadow-sm: 0 1px 2px rgba(16, 24, 40, 0.05);
--shadow-md: 0 8px 24px rgba(16, 24, 40, 0.10);
--shadow-lg: 0 24px 64px rgba(16, 24, 40, 0.18);
--ease-out: cubic-bezier(0.22, 1, 0.36, 1);
--duration-fast: 150ms;
--duration-base: 220ms;
```

- Display: **Archivo** (600/700), used for page titles, share headers, auth headlines.
- UI: **Inter** (400/500/600), 14px base, 1.45 line-height.
- Scale: 11, 12, 13, 14, 16, 20, 24, 32, 40, 56.
- Spacing: 4px base; 8, 12, 16, 20, 24, 32, 40, 48.
- Accent is workspace-configurable; all accent usage goes through `--accent`.
- Dark mode is out of scope for v1; tokens are structured so it can be added.

---

## 13. Copy deck (key strings)

| Context | French | English |
|---|---|---|
| Primary import | Importer | Import |
| Search | Rechercher un média, un lieu, un tag… | Search media, places, tags… |
| All media | Tous les médias | All media |
| Favourites | Mes favoris | Favourites |
| Active shares | Partages actifs | Active shares |
| Share selection | Partager la sélection | Share selection |
| Create share | Créer le partage | Create share |
| Download all | Télécharger tout | Download all |
| Expired share | Ce partage n'est plus disponible. | This share is no longer available. |
| Empty library | Votre photothèque est vide. | Your library is empty. |
| No results | Aucun média ne correspond. | No media matches. |
| Saved | Enregistré | Saved |
| Move to trash | Média déplacé dans la corbeille. | Media moved to trash. |
| Drop zone | Glissez vos fichiers ici | Drop your files here |
| Share created | Partage créé | Share created |
| Copy link | Copier le lien | Copy link |
| Suggested tags | Tags suggérés | Suggested tags |
| Accept | Accepter | Accept |
| Reject | Rejeter | Reject |
| Accept all | Tout accepter | Accept all |
| Analysing | Analyse du contenu… | Analysing content… |
| AI disabled | L'IA n'est pas activée. | AI is not enabled. |

Copy rules: sentence case, no exclamation marks, no “Oops”, no emoji. Dates in `7 nov. 2026`; counts with narrow no-break spaces (`1 248`).

---

## 14. Accessibility & performance

- All interactive elements reachable by keyboard; grid uses roving tabindex and arrow navigation.
- Focus visible: 2px accent ring, 2px offset; never removed.
- Dialogs trap focus, restore focus on close, close on `Esc`.
- Upload and selection changes announced via `aria-live="polite"`.
- Images have alt text from title/description; decorative icons `aria-hidden`.
- Color contrast AA; accent on white tested at ≥4.5:1 for text, 3:1 for UI.
- Respect `prefers-reduced-motion`.
- Thumbnails: 480w for grid, 1280w for lightbox, AVIF/WebP with fallback; `loading="lazy"`; first 12 eager.
- Grid virtualised after 200 items; keyset pagination; no layout shift (fixed aspect ratios).
- Optimistic updates for favourite, tag add/remove, move; reconcile on error.
- Uploads: multipart, resumable, 8 MB parts, 4 concurrent parts per file, 3 files concurrent.

---

## 15. Acceptance criteria

**Library**
- A member can browse, search, filter, sort and open any asset in under three interactions.
- Active filters and result counts are always visible.
- Multi-select shows the correct count and all bulk actions work.
- Empty, loading, error and offline states are covered.

**Upload**
- A 1.5 GB video uploads without passing through the app server and survives a page navigation.
- Thumbnails appear when processing finishes; failures are retryable.
- Duplicate files warn but can still be imported.
- Batch metadata applies to all selected uploads.

**Asset detail**
- Metadata edits persist and reflect in the grid immediately.
- Keyboard navigation works across the lightbox and between assets.
- Delete offers undo and moves to trash.

**Sharing**
- A share can be created in under 15 seconds from selection.
- The link opens for a signed-in member; a signed-out visitor is sent to login and returned to the share.
- A non-member cannot open it; expired and revoked shares show dedicated states.
- Download all produces a valid zip; individual downloads work.
- Active shares show accurate counts and revoke immediately.

**Admin**
- Invites, role changes and removals work with clear states.
- Storage usage matches the sum of stored originals and renditions (within a small margin).
- Activity log records the destructive, sharing and AI settings actions listed above.

**AI tagging**
- Upload a hiking image → suggestions include mountain, hiking and nature; accepting one makes it filterable immediately.
- Rejecting a suggestion keeps it out of tags and search.
- Auto-apply only happens when explicitly enabled and above the threshold.
- Video keyframes produce video-level suggestions, not per-frame noise.
- With AI disabled, upload, manual tags and search all work and no suggestion UI appears.
- Local mode makes no outbound network request.

---

## 16. Prototype checklist

Before implementation, produce static prototypes for:

1. **Library** — desktop grid with date headers, selection mode, filter bar, empty-library drop zone.
2. **Asset detail** — desktop lightbox with metadata panel.
3. **Share page** — editorial header, grid, download-all, expired state.
4. **Mobile library** — grid, filter sheet, selection bar, full-screen lightbox.
5. **Share flow** — creation modal + success state.
6. **Suggestions review** — pending cards, accept/reject, AI-disabled and empty states.

Review against the principles above, then scaffold the app.
