"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import type { AssetDto, MeResponse } from "@phobos/core";
import { Button, Input, Textarea, cn } from "@phobos/ui";
import { clientApi } from "@/lib/client";
import { thumbUrl } from "@/lib/format";
import { Modal } from "./modal";

export function ShareModal({
  open,
  onClose,
  me,
  assets,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  me: MeResponse;
  assets: AssetDto[];
  onCreated?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverId, setCoverId] = useState<string | null>(null);
  const [expiry, setExpiry] = useState<"7" | "30" | "never" | "custom">("7");
  const [customDate, setCustomDate] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [allowDownload, setAllowDownload] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ link: string; title: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const defaultTitle = useMemo(() => {
    if (assets.length === 1) return assets[0]!.title;
    return `Sélection du ${new Date().toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
    })}`;
  }, [assets]);

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setDescription("");
    setCoverId(assets[0]?.id ?? null);
    setExpiry("7");
    setCustomDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setAllowDownload(true);
    setCreated(null);
    setCopied(false);
    setError(null);
  }, [open, defaultTitle, assets]);

  async function create() {
    if (!title.trim() || assets.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const expiresAt =
        expiry === "never"
          ? null
          : expiry === "custom"
            ? new Date(`${customDate}T23:59:59`).toISOString()
            : new Date(Date.now() + Number(expiry) * 24 * 60 * 60 * 1000).toISOString();
      const share = await clientApi.createShare(me.workspace.id, {
        title: title.trim(),
        description: description.trim() || null,
        assetIds: assets.map((asset) => asset.id),
        coverAssetId: coverId,
        expiresAt,
        allowDownload,
      });
      setCreated({
        link: `${window.location.origin}/s/${share.publicId}`,
        title: share.title,
      });
      onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!created) return;
    await navigator.clipboard.writeText(created.link).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={created ? "Partage créé" : "Créer un partage"}
      width="max-w-2xl"
    >
      {created ? (
        <div className="p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e7f5ef] text-[var(--success)]">
              <Check className="h-5 w-5" />
            </span>
            <div>
              <p className="font-medium">Le partage est prêt.</p>
              <p className="text-[12px] text-[var(--ink-muted)]">
                Toute personne membre de l'espace peut ouvrir ce lien.
              </p>
            </div>
          </div>
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
            Lien du partage
          </label>
          <div className="flex gap-2">
            <Input readOnly value={created.link} className="font-mono text-[12px]" />
            <Button variant="primary" onClick={copy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copié" : "Copier"}
            </Button>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Fermer
            </Button>
            <Button variant="secondary" onClick={() => window.open(created.link, "_blank")}>
              <Share2 className="h-4 w-4" />
              Voir le partage
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-0 sm:grid-cols-[1fr_240px]">
          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium" htmlFor="share-title">
                Titre
              </label>
              <Input
                id="share-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium" htmlFor="share-description">
                Description <span className="font-normal text-[var(--ink-subtle)]">(optionnel)</span>
              </label>
              <Textarea
                id="share-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Quelques mots pour accompagner cette sélection…"
                className="min-h-20 text-[12.5px]"
                maxLength={500}
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[12px] font-medium">Expiration</span>
              <div className="flex flex-wrap gap-2">
                {[
                  ["7", "7 jours"],
                  ["30", "30 jours"],
                  ["custom", "Date…"],
                  ["never", "Jamais"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setExpiry(value as typeof expiry)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-[12px]",
                      expiry === value
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {expiry === "custom" ? (
                <Input
                  type="date"
                  value={customDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setCustomDate(event.target.value)}
                  className="h-9 w-48 text-[12px]"
                  aria-label="Date d'expiration"
                />
              ) : null}
            </div>
            <label className="flex items-center gap-2 text-[12.5px] text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={allowDownload}
                onChange={(event) => setAllowDownload(event.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Autoriser le téléchargement des fichiers
            </label>
            {error ? <p className="text-[12px] text-[var(--danger)]">{error}</p> : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={onClose} disabled={loading}>
                Annuler
              </Button>
              <Button variant="primary" onClick={create} disabled={loading || !title.trim()}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Créer le partage
              </Button>
            </div>
          </div>
          <div className="border-t border-[var(--border)] bg-[var(--surface-sunken)] p-4 sm:border-l sm:border-t-0">
            <p className="mb-2 text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
              Couverture
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-2">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setCoverId(asset.id)}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-md border-2 bg-white",
                    coverId === asset.id
                      ? "border-[var(--accent)]"
                      : "border-transparent hover:border-[var(--border-strong)]",
                  )}
                >
                  {asset.variants.thumb ? (
                    <img
                      src={thumbUrl(me.workspace.id, asset.id, "thumb")}
                      alt={asset.title}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  {coverId === asset.id ? (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[var(--ink-subtle)]">
              {assets.length} média{assets.length > 1 ? "s" : ""} dans ce partage.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
