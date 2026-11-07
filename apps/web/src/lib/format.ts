import type { AssetDto } from "@phobos/core";
import { formatDate, formatNumber, type Locale } from "@phobos/i18n";

export function assetDate(asset: AssetDto): string | null {
  return asset.capturedAt ?? asset.createdAt;
}

export function displayDate(value: string | null, locale: Locale) {
  if (!value) return "";
  return formatDate(value, locale);
}

export function displayCount(value: number, locale: Locale) {
  return formatNumber(value, locale);
}

export function assetSubtitle(asset: AssetDto, locale: Locale) {
  const kind = asset.kind === "video" ? (locale === "fr" ? "Vidéo" : "Video") : (locale === "fr" ? "Photo" : "Photo");
  const place = asset.locationName ?? (locale === "fr" ? "Lieu à renseigner" : "Location missing");
  const date = assetDate(asset);
  const year = date ? new Date(date).getFullYear() : null;
  return [kind, place, year].filter(Boolean).join(" · ");
}

export function thumbUrl(workspaceId: string, assetId: string, variant: "thumb" | "preview" | "poster" = "thumb") {
  return `/api/v1/workspaces/${workspaceId}/assets/${assetId}/file?variant=${variant}`;
}

export function shareFileUrl(
  workspaceId: string,
  publicId: string,
  assetId: string,
  variant: "thumb" | "preview" | "poster" | "video" = "thumb",
) {
  return `/api/v1/workspaces/${workspaceId}/shares/${publicId}/assets/${assetId}/file?variant=${variant}`;
}

export function downloadUrl(workspaceId: string, assetId: string) {
  return `/api/v1/workspaces/${workspaceId}/assets/${assetId}/download`;
}

export function shareDownloadUrl(workspaceId: string, publicId: string, assetId: string) {
  return `/api/v1/workspaces/${workspaceId}/shares/${publicId}/download/${assetId}`;
}

export function shareZipUrl(workspaceId: string, publicId: string) {
  return `/api/v1/workspaces/${workspaceId}/shares/${publicId}/zip`;
}

export function formatDuration(ms: number | null) {
  if (!ms || ms <= 0) return null;
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
