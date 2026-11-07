import { z } from "zod";

export const ROLES = ["owner", "admin", "contributor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const CAPABILITIES = [
  "workspace:manage",
  "members:manage",
  "media:read",
  "media:download",
  "media:upload",
  "media:edit",
  "media:delete_own",
  "media:delete_any",
  "media:restore",
  "shares:create",
  "shares:manage_all",
  "ai:manage",
  "audit:read",
] as const;
export type Capability = (typeof CAPABILITIES)[number];

const roleCapabilities: Record<Role, Capability[]> = {
  viewer: ["media:read", "media:download"],
  contributor: [
    "media:read",
    "media:download",
    "media:upload",
    "media:edit",
    "media:delete_own",
    "shares:create",
  ],
  admin: [
    "media:read",
    "media:download",
    "media:upload",
    "media:edit",
    "media:delete_own",
    "media:delete_any",
    "media:restore",
    "shares:create",
    "shares:manage_all",
    "members:manage",
    "workspace:manage",
    "ai:manage",
    "audit:read",
  ],
  owner: [...CAPABILITIES],
};

export function can(role: Role, capability: Capability): boolean {
  return roleCapabilities[role].includes(capability);
}

export function assertRole(value: string): Role {
  return ROLES.includes(value as Role) ? (value as Role) : "viewer";
}

export const ASSET_STATUSES = [
  "uploading",
  "processing",
  "ready",
  "failed",
  "trashed",
] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const AI_STATUSES = [
  "pending",
  "processing",
  "ready",
  "failed",
  "disabled",
] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

export const ASSET_KINDS = ["image", "video"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const shareAccessModes = ["workspace"] as const;

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  accent: string;
  locale: string;
  quotaBytes: number;
  usedBytes: number;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
}

export interface MeResponse {
  user: SessionUser;
  workspace: WorkspaceSummary;
  role: Role;
  capabilities: Capability[];
}

export interface FolderDto {
  id: string;
  parentId: string | null;
  name: string;
  position: number;
  assetCount: number;
  children: FolderDto[];
}

export interface TagDto {
  id: string;
  name: string;
  slug: string;
  color: string | null;
  assetCount?: number;
  source?: "manual" | "ai" | "import";
}

export interface AssetDto {
  id: string;
  kind: AssetKind;
  status: AssetStatus;
  aiStatus: AiStatus;
  title: string;
  description: string | null;
  credit: string | null;
  locationName: string | null;
  lat: number | null;
  lng: number | null;
  capturedAt: string | null;
  createdAt: string;
  mimeType: string;
  originalFilename: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  thumbhash: string | null;
  folderId: string | null;
  folderName: string | null;
  uploadedBy: string;
  uploaderName: string;
  favorite: boolean;
  tags: TagDto[];
  variants: { thumb: boolean; preview: boolean; poster: boolean };
}

export interface AssetSuggestionDto {
  id: string;
  assetId: string;
  labelKey: string;
  label: string;
  confidence: number;
  source: string;
  model: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
}

export interface ShareDto {
  id: string;
  publicId: string;
  title: string;
  description: string | null;
  coverAssetId: string | null;
  expiresAt: string | null;
  allowDownload: boolean;
  viewCount: number;
  downloadCount: number;
  revokedAt: string | null;
  createdAt: string;
  createdBy: string;
  creatorName: string;
  itemCount: number;
  coverThumb: string | null;
  assets?: AssetDto[];
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
  total: number;
}

const nonEmpty = z.string().trim().min(1);

export const createFolderSchema = z.object({
  name: nonEmpty.max(80),
  parentId: z.string().uuid().nullable().optional(),
});

export const updateFolderSchema = z.object({
  name: nonEmpty.max(80).optional(),
  parentId: z.string().uuid().nullable().optional(),
  position: z.number().int().optional(),
});

export const assetQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  folderId: z.string().uuid().optional(),
  type: z.enum(["image", "video"]).optional(),
  tag: z.string().optional(),
  place: z.string().optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  uploader: z.string().uuid().optional(),
  favorite: z.enum(["true", "false"]).optional(),
  trash: z.enum(["true", "false"]).optional(),
  sort: z
    .enum(["newest", "oldest", "captured", "name", "size"])
    .default("newest"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(48),
});

export type AssetQuery = z.infer<typeof assetQuerySchema>;

export const updateAssetSchema = z.object({
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  credit: z.string().trim().max(160).nullable().optional(),
  locationName: z.string().trim().max(160).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  capturedAt: z.string().datetime().nullable().optional(),
  folderId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
});

export const createTagSchema = z.object({
  name: nonEmpty.max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const createShareSchema = z.object({
  title: nonEmpty.max(80),
  description: z.string().trim().max(500).nullable().optional(),
  assetIds: z.array(z.string().uuid()).min(1).max(500),
  coverAssetId: z.string().uuid().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  allowDownload: z.boolean().default(true),
});

export const inviteMemberSchema = z.object({
  email: z.email(),
  role: z.enum(["admin", "contributor", "viewer"]).default("contributor"),
});

export const updateMemberSchema = z.object({
  role: z.enum(["admin", "contributor", "viewer"]),
});

export const updateWorkspaceSchema = z.object({
  name: nonEmpty.max(80).optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  locale: z.enum(["fr", "en"]).optional(),
  logo: z.string().max(500).nullable().optional(),
});

export const aiSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.enum(["stub", "local", "disabled"]).optional(),
  minConfidence: z.number().min(0).max(1).optional(),
  autoApplyThreshold: z.number().min(0).max(1).nullable().optional(),
});

export const taxonomyLabelSchema = z.object({
  key: nonEmpty.max(60),
  labelFr: nonEmpty.max(80),
  labelEn: nonEmpty.max(80),
  promptEn: nonEmpty.max(240),
  category: nonEmpty.max(60),
  threshold: z.number().min(0).max(1).default(0.55),
  active: z.boolean().default(true),
});

export const suggestionDecisionSchema = z.object({
  decision: z.enum(["accept", "reject"]),
});

export const bulkSuggestionDecisionSchema = z.object({
  suggestionIds: z.array(z.string().uuid()).min(1).max(500),
  decision: z.enum(["accept", "reject"]),
});

export interface TaxonomySeed {
  key: string;
  labelFr: string;
  labelEn: string;
  promptEn: string;
  category: string;
  threshold: number;
}

export const DEFAULT_TAXONOMY: TaxonomySeed[] = [
  { key: "nature", labelFr: "Nature", labelEn: "Nature", promptEn: "a nature scene with plants or landscape", category: "Nature", threshold: 0.45 },
  { key: "mountain", labelFr: "Montagne", labelEn: "Mountain", promptEn: "a landscape with mountains or hills", category: "Nature", threshold: 0.5 },
  { key: "hiking", labelFr: "Randonnée", labelEn: "Hiking", promptEn: "people hiking on a trail in nature", category: "Activités", threshold: 0.5 },
  { key: "forest", labelFr: "Forêt", labelEn: "Forest", promptEn: "a dense forest with trees", category: "Nature", threshold: 0.5 },
  { key: "waterfall", labelFr: "Cascade", labelEn: "Waterfall", promptEn: "a waterfall with falling water", category: "Nature", threshold: 0.55 },
  { key: "beach", labelFr: "Plage", labelEn: "Beach", promptEn: "a sandy beach next to the sea", category: "Nature", threshold: 0.55 },
  { key: "lagoon", labelFr: "Lagon", labelEn: "Lagoon", promptEn: "a turquoise lagoon with clear shallow water", category: "Nature", threshold: 0.55 },
  { key: "mangrove", labelFr: "Mangrove", labelEn: "Mangrove", promptEn: "mangrove trees with roots in the water", category: "Nature", threshold: 0.6 },
  { key: "ocean", labelFr: "Océan", labelEn: "Ocean", promptEn: "the open ocean with waves", category: "Nature", threshold: 0.55 },
  { key: "boat", labelFr: "Bateau", labelEn: "Boat", promptEn: "a boat on the water", category: "Activités", threshold: 0.55 },
  { key: "snorkelling", labelFr: "Snorkeling", labelEn: "Snorkelling", promptEn: "people snorkelling or diving in clear water", category: "Activités", threshold: 0.6 },
  { key: "wildlife", labelFr: "Faune", labelEn: "Wildlife", promptEn: "a wild animal in its natural habitat", category: "Faune & flore", threshold: 0.55 },
  { key: "bird", labelFr: "Oiseau", labelEn: "Bird", promptEn: "a bird in nature", category: "Faune & flore", threshold: 0.6 },
  { key: "fish", labelFr: "Poisson", labelEn: "Fish", promptEn: "a fish underwater", category: "Faune & flore", threshold: 0.6 },
  { key: "heritage", labelFr: "Patrimoine", labelEn: "Heritage", promptEn: "a historic building or cultural heritage site", category: "Culture", threshold: 0.55 },
  { key: "market", labelFr: "Marché", labelEn: "Market", promptEn: "a colourful outdoor market with people", category: "Culture", threshold: 0.6 },
  { key: "event", labelFr: "Événement", labelEn: "Event", promptEn: "a public event or festival with a crowd", category: "Événements", threshold: 0.6 },
  { key: "portrait", labelFr: "Portrait", labelEn: "Portrait", promptEn: "a close-up portrait of a person", category: "Personnes", threshold: 0.6 },
  { key: "food", labelFr: "Cuisine", labelEn: "Food", promptEn: "a plate of food or local cuisine", category: "Cuisine", threshold: 0.6 },
  { key: "architecture", labelFr: "Architecture", labelEn: "Architecture", promptEn: "a building or architectural detail", category: "Culture", threshold: 0.55 },
];

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const units = ["Ko", "Mo", "Go", "To"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function confidenceBand(confidence: number): "strong" | "medium" {
  return confidence >= 0.7 ? "strong" : "medium";
}
