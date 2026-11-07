"use client";

import { Check, Heart, ImageOff, Loader2, Play } from "lucide-react";
import type { AssetDto } from "@phobos/core";
import { cn } from "@phobos/ui";
import { assetSubtitle, assetDate, thumbUrl, formatDuration } from "@/lib/format";

export function MediaCard({
  asset,
  workspaceId,
  selected,
  selectionMode,
  onSelect,
  onOpen,
  onFavorite,
}: {
  asset: AssetDto;
  workspaceId: string;
  selected: boolean;
  selectionMode: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onFavorite: () => void;
}) {
  const ready = asset.status === "ready" && asset.variants.thumb;
  const duration = formatDuration(asset.durationMs);
  const year = assetDate(asset) ? new Date(assetDate(asset)!).getFullYear() : null;

  return (
    <article
      className={cn(
        "media-tile group relative rounded-[12px] p-1.5 transition-colors",
        selected
          ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
          : "hover:bg-white hover:shadow-[var(--shadow-sm)]",
      )}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen();
          }
        }}
        className="block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
        aria-label={`Ouvrir ${asset.title}`}
      >
        <div className="relative aspect-[4/3] overflow-hidden rounded-[9px] bg-[var(--surface-sunken)]">
          {ready ? (
            <img
              src={thumbUrl(workspaceId, asset.id, asset.kind === "video" ? "poster" : "thumb")}
              alt={asset.title}
              loading="lazy"
              className="media-tile-image h-full w-full object-cover"
            />
          ) : asset.status === "failed" ? (
            <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--ink-subtle)]">
              <ImageOff className="h-5 w-5" />
              <span className="text-[10px]">Échec</span>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-[var(--ink-subtle)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-[10px]">
                {asset.aiStatus === "processing" ? "Analyse…" : "Traitement…"}
              </span>
            </div>
          )}
          {asset.kind === "video" && ready ? (
            <>
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm">
                  <Play className="h-4 w-4 fill-current" />
                </span>
              </span>
              {duration ? (
                <span className="absolute bottom-2 right-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {duration}
                </span>
              ) : null}
            </>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSelect();
            }}
            aria-label={selected ? "Désélectionner" : "Sélectionner"}
            className={cn(
              "absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border transition-all",
              selected
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-white/70 bg-black/20 text-transparent backdrop-blur-sm hover:border-white hover:bg-black/35",
              selectionMode ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onFavorite();
            }}
            aria-label={asset.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            className={cn(
              "absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border border-white/60 bg-black/20 text-white backdrop-blur-sm transition-opacity hover:bg-black/35",
              asset.favorite ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", asset.favorite && "fill-current text-[var(--accent)]")} />
          </button>
        </div>
        <div className="mt-2 px-0.5">
          <h3 className="truncate text-[13px] font-medium leading-tight text-[var(--ink)]">
            {asset.title}
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
            {asset.kind === "video" ? "Vidéo" : "Photo"} ·{" "}
            {asset.locationName ?? "Lieu à renseigner"}
            {year ? ` · ${year}` : ""}
          </p>
          {asset.tags.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {asset.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full border border-[var(--border)] bg-white px-1.5 py-0.5 text-[9.5px] text-[var(--ink-muted)]"
                >
                  {tag.name}
                </span>
              ))}
              {asset.tags.length > 2 ? (
                <span className="px-1 text-[9.5px] text-[var(--ink-subtle)]">
                  +{asset.tags.length - 2}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
