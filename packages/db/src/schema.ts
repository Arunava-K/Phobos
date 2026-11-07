import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

const now = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

// Better Auth models -------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: now(),
  updatedAt: updated(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: now(),
    updatedAt: updated(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: now(),
    updatedAt: updated(),
  },
  (table) => [index("account_user_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: now(),
    updatedAt: updated(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// Product models -----------------------------------------------------------

export const workspace = pgTable("workspace", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  accent: text("accent").notNull().default("#F4512C"),
  locale: text("locale").notNull().default("fr"),
  quotaBytes: bigint("quota_bytes", { mode: "number" }).notNull().default(107_374_182_400),
  aiEnabled: boolean("ai_enabled").notNull().default(true),
  aiProvider: text("ai_provider").notNull().default("stub"),
  aiMinConfidence: real("ai_min_confidence").notNull().default(0.55),
  aiAutoApplyThreshold: real("ai_auto_apply_threshold"),
  createdAt: now(),
});

export const membership = pgTable(
  "membership",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("contributor"),
    status: text("status").notNull().default("active"),
    createdAt: now(),
  },
  (table) => [
    uniqueIndex("membership_workspace_user_idx").on(table.workspaceId, table.userId),
    index("membership_user_idx").on(table.userId),
  ],
);

export const invitation = pgTable(
  "invitation",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role").notNull().default("contributor"),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: now(),
  },
  (table) => [index("invitation_workspace_idx").on(table.workspaceId)],
);

export const folder = pgTable(
  "folder",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnyPgColumn => folder.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: now(),
  },
  (table) => [
    index("folder_workspace_idx").on(table.workspaceId),
    index("folder_parent_idx").on(table.parentId),
  ],
);

export const asset = pgTable(
  "asset",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    folderId: text("folder_id").references(() => folder.id, { onDelete: "set null" }),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("processing"),
    title: text("title").notNull(),
    description: text("description"),
    credit: text("credit"),
    locationName: text("location_name"),
    lat: real("lat"),
    lng: real("lng"),
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    camera: text("camera"),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    width: integer("width"),
    height: integer("height"),
    durationMs: integer("duration_ms"),
    checksum: text("checksum"),
    thumbhash: text("thumbhash"),
    aiStatus: text("ai_status").notNull().default("pending"),
    aiProcessedAt: timestamp("ai_processed_at", { withTimezone: true }),
    aiModel: text("ai_model"),
    originalKey: text("original_key").notNull(),
    createdAt: now(),
    updatedAt: updated(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("asset_workspace_created_idx").on(table.workspaceId, table.createdAt),
    index("asset_workspace_folder_idx").on(table.workspaceId, table.folderId),
    index("asset_workspace_status_idx").on(table.workspaceId, table.status),
    index("asset_workspace_ai_idx").on(table.workspaceId, table.aiStatus),
    index("asset_checksum_idx").on(table.workspaceId, table.checksum),
  ],
);

export const assetRendition = pgTable(
  "asset_rendition",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    variant: text("variant").notNull(),
    key: text("key").notNull(),
    width: integer("width"),
    height: integer("height"),
    format: text("format").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    createdAt: now(),
  },
  (table) => [uniqueIndex("asset_rendition_variant_idx").on(table.assetId, table.variant)],
);

export const tag = pgTable(
  "tag",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    color: text("color"),
    createdAt: now(),
  },
  (table) => [uniqueIndex("tag_workspace_slug_idx").on(table.workspaceId, table.slug)],
);

export const assetTag = pgTable(
  "asset_tag",
  {
    assetId: text("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
    source: text("source").notNull().default("manual"),
    confidence: real("confidence"),
    createdAt: now(),
  },
  (table) => [
    primaryKey({ columns: [table.assetId, table.tagId] }),
    index("asset_tag_tag_idx").on(table.tagId),
  ],
);

export const taxonomyLabel = pgTable(
  "taxonomy_label",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    labelFr: text("label_fr").notNull(),
    labelEn: text("label_en").notNull(),
    promptEn: text("prompt_en").notNull(),
    category: text("category").notNull(),
    threshold: real("threshold").notNull().default(0.55),
    active: boolean("active").notNull().default(true),
    createdAt: now(),
    updatedAt: updated(),
  },
  (table) => [uniqueIndex("taxonomy_workspace_key_idx").on(table.workspaceId, table.key)],
);

export const tagSuggestion = pgTable(
  "tag_suggestion",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    labelKey: text("label_key").notNull(),
    confidence: real("confidence").notNull(),
    source: text("source").notNull().default("local-clip"),
    model: text("model").notNull(),
    status: text("status").notNull().default("pending"),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: now(),
  },
  (table) => [
    index("suggestion_workspace_status_idx").on(table.workspaceId, table.status),
    index("suggestion_asset_idx").on(table.assetId),
    uniqueIndex("suggestion_asset_label_model_idx").on(
      table.assetId,
      table.labelKey,
      table.model,
    ),
  ],
);

export const favorite = pgTable(
  "favorite",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    createdAt: now(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.assetId] })],
);

export const share = pgTable(
  "share",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    publicId: text("public_id").notNull().unique(),
    accessMode: text("access_mode").notNull().default("workspace"),
    title: text("title").notNull(),
    description: text("description"),
    coverAssetId: text("cover_asset_id").references(() => asset.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    allowDownload: boolean("allow_download").notNull().default(true),
    viewCount: integer("view_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: now(),
  },
  (table) => [index("share_workspace_idx").on(table.workspaceId, table.createdAt)],
);

export const shareItem = pgTable(
  "share_item",
  {
    shareId: text("share_id")
      .notNull()
      .references(() => share.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.shareId, table.assetId] })],
);

export const activityEvent = pgTable(
  "activity_event",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: now(),
  },
  (table) => [index("activity_workspace_created_idx").on(table.workspaceId, table.createdAt)],
);

export const schema = {
  user,
  session,
  account,
  verification,
  workspace,
  membership,
  invitation,
  folder,
  asset,
  assetRendition,
  tag,
  assetTag,
  taxonomyLabel,
  tagSuggestion,
  favorite,
  share,
  shareItem,
  activityEvent,
};
