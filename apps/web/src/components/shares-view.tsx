"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Link2, Share2, Trash2 } from "lucide-react";
import type { MeResponse, ShareDto } from "@phobos/core";
import { Badge, Button, cn } from "@phobos/ui";
import { clientApi } from "@/lib/client";
import { thumbUrl } from "@/lib/format";

function shareStatus(share: ShareDto) {
  if (share.revokedAt) return "revoked" as const;
  if (share.expiresAt && new Date(share.expiresAt).getTime() < Date.now()) return "expired" as const;
  return "active" as const;
}

export function SharesView({
  me,
  initialShares,
}: {
  me: MeResponse;
  initialShares: ShareDto[];
}) {
  const router = useRouter();
  const [shares, setShares] = useState(initialShares);
  const [filter, setFilter] = useState<"all" | "active" | "expired" | "revoked">("all");
  const [toast, setToast] = useState<string | null>(null);

  const filtered = shares.filter((share) => filter === "all" || shareStatus(share) === filter);

  async function copy(share: ShareDto) {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${share.publicId}`);
    setToast("Lien copié.");
    setTimeout(() => setToast(null), 1800);
  }

  async function revoke(share: ShareDto) {
    if (!window.confirm("Révoquer ce partage ? Le lien ne fonctionnera plus pour personne.")) return;
    try {
      await clientApi.revokeShare(me.workspace.id, share.id);
      setShares((current) =>
        current.map((entry) =>
          entry.id === share.id ? { ...entry, revokedAt: new Date().toISOString() } : entry,
        ),
      );
      router.refresh();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Révocation impossible.");
    }
  }

  return (
    <div className="px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
            Diffusion
          </p>
          <h1 className="font-display text-[28px] font-semibold leading-tight">Partages actifs</h1>
          <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
            Des sélections prêtes à présenter, avec expiration et suivi des consultations.
          </p>
        </div>
        <Button variant="primary" onClick={() => router.push("/library")}>
          <Share2 className="h-4 w-4" />
          Nouveau partage
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          ["all", "Tous"],
          ["active", "Actifs"],
          ["expired", "Expirés"],
          ["revoked", "Révoqués"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value as typeof filter)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[11.5px] font-medium",
              filter === value
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-white text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-white/55 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Link2 className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-[22px] font-semibold">Aucun partage actif.</h2>
          <p className="mt-1 max-w-md text-[13px] text-[var(--ink-muted)]">
            Sélectionnez des médias dans la bibliothèque et créez votre premier partage.
          </p>
          <Button variant="primary" className="mt-4" onClick={() => router.push("/library")}>
            Parcourir les médias
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-white">
          <div className="grid grid-cols-[52px_1fr_100px_120px_100px_90px_110px] items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-sunken)] px-4 py-2.5 text-[10px] font-medium uppercase tracking-wide text-[var(--ink-subtle)] max-lg:grid-cols-[48px_1fr_90px_100px]">
            <span />
            <span>Titre</span>
            <span className="max-lg:hidden">Médias</span>
            <span className="max-lg:hidden">Expire</span>
            <span>Statut</span>
            <span className="max-lg:hidden">Vues</span>
            <span className="text-right">Actions</span>
          </div>
          {filtered.map((share) => {
            const status = shareStatus(share);
            return (
              <div
                key={share.id}
                className="grid grid-cols-[52px_1fr_100px_120px_100px_90px_110px] items-center gap-3 border-b border-[var(--border)] px-4 py-3 last:border-0 hover:bg-[var(--surface-sunken)] max-lg:grid-cols-[48px_1fr_90px_100px]"
              >
                <div className="h-10 w-12 overflow-hidden rounded-md bg-[var(--surface-sunken)]">
                  {share.coverAssetId ? (
                    <img
                      src={thumbUrl(me.workspace.id, share.coverAssetId, "thumb")}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium">{share.title}</p>
                  <p className="truncate text-[10.5px] text-[var(--ink-muted)]">
                    {share.creatorName} · {new Date(share.createdAt).toLocaleDateString("fr-FR")}
                  </p>
                </div>
                <span className="text-[11.5px] text-[var(--ink-muted)] max-lg:hidden">
                  {share.itemCount} média{share.itemCount > 1 ? "s" : ""}
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)] max-lg:hidden">
                  {share.expiresAt ? new Date(share.expiresAt).toLocaleDateString("fr-FR") : "Jamais"}
                </span>
                <span>
                  <Badge tone={status === "active" ? "success" : status === "expired" ? "warning" : "neutral"}>
                    {status === "active" ? "Actif" : status === "expired" ? "Expiré" : "Révoqué"}
                  </Badge>
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)] max-lg:hidden">
                  {share.viewCount}
                </span>
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => copy(share)}
                    className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-white hover:text-[var(--ink)]"
                    aria-label="Copier le lien"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    href={`/s/${share.publicId}`}
                    className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-white hover:text-[var(--ink)]"
                    aria-label="Ouvrir"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  {status === "active" ? (
                    <button
                      type="button"
                      onClick={() => revoke(share)}
                      className="rounded-md p-1.5 text-[var(--ink-subtle)] hover:bg-white hover:text-[var(--danger)]"
                      aria-label="Révoquer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {toast ? (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2 text-[12px] font-medium text-white shadow-lg lg:bottom-6">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
