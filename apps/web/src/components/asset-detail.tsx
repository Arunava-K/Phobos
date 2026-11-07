"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { AssetDto, MeResponse } from "@phobos/core";
import { confidenceBand, formatBytes } from "@phobos/core";
import { Badge, Button, Input, Textarea, cn } from "@phobos/ui";
import type { SuggestionDto } from "@phobos/api-client";
import { clientApi } from "@/lib/client";
import { assetDate, downloadUrl, formatDuration } from "@/lib/format";

export function AssetDetail({
  asset,
  me,
  onClose,
  onChanged,
  onShare,
  onPrev,
  onNext,
  trashMode = false,
}: {
  asset: AssetDto;
  me: MeResponse;
  onClose: () => void;
  onChanged: (asset?: AssetDto) => void;
  onShare: (asset: AssetDto) => void;
  onPrev?: () => void;
  onNext?: () => void;
  trashMode?: boolean;
}) {
  const [title, setTitle] = useState(asset.title);
  const [description, setDescription] = useState(asset.description ?? "");
  const [location, setLocation] = useState(asset.locationName ?? "");
  const [credit, setCredit] = useState(asset.credit ?? "");
  const [tags, setTags] = useState(asset.tags.map((tag) => tag.name));
  const [tagInput, setTagInput] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionDto[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = me.capabilities.includes("media:edit") && !trashMode;
  const canShare = me.capabilities.includes("shares:create") && !trashMode;

  useEffect(() => {
    setTitle(asset.title);
    setDescription(asset.description ?? "");
    setLocation(asset.locationName ?? "");
    setCredit(asset.credit ?? "");
    setTags(asset.tags.map((tag) => tag.name));
    setMessage(null);
    setError(null);
  }, [asset]);

  useEffect(() => {
    let cancelled = false;
    setSuggestionsLoading(true);
    clientApi
      .assetSuggestions(me.workspace.id, asset.id)
      .then((response) => {
        if (!cancelled) setSuggestions(response.items);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setSuggestionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [asset.id, me.workspace.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onPrev?.();
      if (event.key === "ArrowRight") onNext?.();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, onPrev, onNext]);

  const dirty = useMemo(
    () =>
      title !== asset.title ||
      description !== (asset.description ?? "") ||
      location !== (asset.locationName ?? "") ||
      credit !== (asset.credit ?? "") ||
      tags.join("|") !== asset.tags.map((tag) => tag.name).join("|"),
    [title, description, location, credit, tags, asset],
  );

  function addTag() {
    const value = tagInput.trim();
    if (!value || tags.includes(value)) return;
    setTags((current) => [...current, value]);
    setTagInput("");
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const updated = await clientApi.updateAsset(me.workspace.id, asset.id, {
        title,
        description: description || null,
        locationName: location || null,
        credit: credit || null,
        tags,
      });
      setMessage("Enregistré");
      onChanged(updated);
      setTimeout(() => setMessage(null), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function decideSuggestion(id: string, decision: "accept" | "reject") {
    try {
      if (decision === "accept") await clientApi.acceptSuggestion(me.workspace.id, id);
      else await clientApi.rejectSuggestion(me.workspace.id, id);
      setSuggestions((current) => current.filter((item) => item.id !== id));
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function deleteAsset() {
    if (!window.confirm("Déplacer ce média dans la corbeille ?")) return;
    try {
      await clientApi.deleteAsset(me.workspace.id, asset.id);
      onClose();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function restoreAsset() {
    try {
      await clientApi.restoreAsset(me.workspace.id, asset.id);
      onClose();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restauration impossible.");
    }
  }

  async function toggleFavorite() {
    try {
      await clientApi.toggleFavorite(me.workspace.id, asset.id);
      onChanged();
    } catch {
      // ignore
    }
  }

  const previewVariant = asset.kind === "video" ? "poster" : "preview";
  const videoVariant =
    asset.kind === "video" && asset.variants.preview
      ? `/api/v1/workspaces/${me.workspace.id}/assets/${asset.id}/file?variant=video`
      : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[rgba(8,12,18,0.86)] backdrop-blur-[3px]">
      <div className="flex items-center justify-between px-4 py-3 text-white/70">
        <span className="text-[11px] tabular-nums">{asset.title}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 hover:bg-white/10 hover:text-white"
          aria-label="Fermer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative flex min-h-[38vh] flex-1 items-center justify-center px-3 pb-3 lg:min-h-0 lg:px-8">
          {onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white/80 backdrop-blur hover:bg-black/55 hover:text-white"
              aria-label="Média précédent"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : null}
          {asset.kind === "video" && videoVariant ? (
            <video
              src={videoVariant}
              poster={`/api/v1/workspaces/${me.workspace.id}/assets/${asset.id}/file?variant=poster`}
              controls
              className="max-h-[78vh] max-w-full rounded-[10px] bg-black shadow-[var(--shadow-lg)]"
            />
          ) : asset.variants.thumb ? (
            <img
              src={`/api/v1/workspaces/${me.workspace.id}/assets/${asset.id}/file?variant=${previewVariant}`}
              alt={asset.title}
              className="max-h-[78vh] max-w-full rounded-[10px] object-contain shadow-[var(--shadow-lg)]"
            />
          ) : (
            <div className="flex h-64 w-full max-w-xl items-center justify-center rounded-xl border border-white/15 bg-white/5 text-sm text-white/60">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Traitement en cours…
            </div>
          )}
          {onNext ? (
            <button
              type="button"
              onClick={onNext}
              className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white/80 backdrop-blur hover:bg-black/55 hover:text-white"
              aria-label="Média suivant"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <aside className="scrollbar-thin max-h-[55vh] w-full overflow-y-auto border-t border-white/10 bg-white p-5 lg:max-h-none lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              {canEdit ? (
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="w-full rounded-md border border-transparent px-1 py-0.5 font-display text-[20px] font-semibold leading-tight text-[var(--ink)] hover:border-[var(--border)] focus:border-[var(--accent)] focus:outline-none"
                  aria-label="Titre"
                />
              ) : (
                <h2 className="font-display text-[20px] font-semibold leading-tight">{asset.title}</h2>
              )}
              <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">
                {asset.kind === "video" ? "Vidéo" : "Photo"}
                {asset.width && asset.height ? ` · ${asset.width} × ${asset.height}` : ""}
                {asset.durationMs ? ` · ${formatDuration(asset.durationMs)}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleFavorite}
              className={cn(
                "rounded-lg border border-[var(--border)] p-2 text-[var(--ink-muted)] hover:text-[var(--accent)]",
                asset.favorite && "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]",
              )}
              aria-label="Favori"
            >
              <Heart className={cn("h-4 w-4", asset.favorite && "fill-current")} />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={downloadUrl(me.workspace.id, asset.id)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] px-3 text-[12.5px] font-medium hover:bg-[var(--surface-sunken)]"
            >
              <Download className="h-3.5 w-3.5" />
              Télécharger
            </a>
            {trashMode ? (
              <Button size="sm" variant="primary" onClick={restoreAsset}>
                Restaurer
              </Button>
            ) : (
              <>
                {canShare ? (
                  <Button size="sm" variant="primary" onClick={() => onShare(asset)}>
                    <Sparkles className="h-3.5 w-3.5" />
                    Partager
                  </Button>
                ) : null}
                {canEdit ? (
                  <Button size="sm" variant="ghost" onClick={deleteAsset}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Corbeille
                  </Button>
                ) : null}
              </>
            )}
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                Description
              </label>
              {canEdit ? (
                <Textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Ajouter une description…"
                  className="min-h-16 text-[12.5px]"
                />
              ) : (
                <p className="text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
                  {asset.description || "Aucune description."}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                Tags
              </label>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tagName) => (
                  <span
                    key={tagName}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white px-2 py-1 text-[11px] text-[var(--ink-muted)]"
                  >
                    {tagName}
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => setTags((current) => current.filter((value) => value !== tagName))}
                        className="text-[var(--ink-subtle)] hover:text-[var(--danger)]"
                        aria-label={`Retirer ${tagName}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    ) : null}
                  </span>
                ))}
              </div>
              {canEdit ? (
                <div className="mt-2 flex gap-1.5">
                  <Input
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="Ajouter un tag…"
                    className="h-8 text-[12px]"
                  />
                  <Button size="sm" variant="secondary" onClick={addTag}>
                    Ajouter
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Tags suggérés
                {suggestionsLoading ? <Loader2 className="ml-auto h-3 w-3 animate-spin" /> : null}
              </div>
              {suggestions.length === 0 && !suggestionsLoading ? (
                <p className="text-[11.5px] text-[var(--ink-subtle)]">
                  {asset.aiStatus === "processing"
                    ? "Analyse du contenu…"
                    : asset.aiStatus === "disabled"
                      ? "L'IA n'est pas activée."
                      : "Aucune suggestion pour ce média."}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {suggestions.map((suggestion) => (
                    <div
                      key={suggestion.id}
                      className="flex items-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-white/70 px-2 py-1.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium">{suggestion.label}</span>
                        <span className="text-[9.5px] text-[var(--ink-subtle)]">
                          {confidenceBand(suggestion.confidence) === "strong"
                            ? "Suggestion forte"
                            : "Suggestion"}
                        </span>
                      </span>
                      {canEdit ? (
                        <>
                          <button
                            type="button"
                            onClick={() => decideSuggestion(suggestion.id, "accept")}
                            className="rounded-md bg-[var(--accent)] px-2 py-1 text-[10px] font-medium text-white"
                          >
                            Accepter
                          </button>
                          <button
                            type="button"
                            onClick={() => decideSuggestion(suggestion.id, "reject")}
                            className="rounded-md px-2 py-1 text-[10px] font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)]"
                          >
                            Rejeter
                          </button>
                        </>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                  Lieu
                </span>
                <Input
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  disabled={!canEdit}
                  className="h-8 text-[12px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                  Crédit
                </span>
                <Input
                  value={credit}
                  onChange={(event) => setCredit(event.target.value)}
                  disabled={!canEdit}
                  className="h-8 text-[12px]"
                />
              </label>
            </div>

            <dl className="space-y-1.5 border-t border-[var(--border)] pt-3 text-[11.5px]">
              {[
                ["Date", assetDate(asset) ? new Date(assetDate(asset)!).toLocaleDateString("fr-FR") : "Non renseignée"],
                ["Taille", formatBytes(asset.sizeBytes)],
                ["Importé par", asset.uploaderName],
                ["Fichier", asset.originalFilename],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-[var(--ink-subtle)]">{label}</dt>
                  <dd className="truncate text-right text-[var(--ink-muted)]">{value}</dd>
                </div>
              ))}
            </dl>

            {dirty ? (
              <div className="sticky bottom-0 flex items-center gap-2 border-t border-[var(--border)] bg-white pt-3">
                <Button variant="primary" size="sm" onClick={save} disabled={saving}>
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Enregistrer
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setTitle(asset.title);
                    setDescription(asset.description ?? "");
                    setLocation(asset.locationName ?? "");
                    setCredit(asset.credit ?? "");
                    setTags(asset.tags.map((tag) => tag.name));
                  }}
                >
                  Annuler
                </Button>
                {message ? <span className="text-[11px] text-[var(--success)]">{message}</span> : null}
              </div>
            ) : message ? (
              <p className="text-[11px] text-[var(--success)]">{message}</p>
            ) : null}
            {error ? <p className="text-[11px] text-[var(--danger)]">{error}</p> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
