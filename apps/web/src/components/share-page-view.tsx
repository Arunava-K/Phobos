"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import type { AssetDto, ShareDto } from "@phobos/core";
import { Button } from "@phobos/ui";
import { shareDownloadUrl, shareFileUrl, shareZipUrl } from "@/lib/format";

export function SharePageView({
  workspaceId,
  workspaceName,
  workspaceLogo,
  share,
  assets,
  available,
  reason,
}: {
  workspaceId: string;
  workspaceName: string;
  workspaceLogo: string | null;
  share: ShareDto;
  assets: AssetDto[];
  available: boolean;
  reason: "expired" | "revoked" | null;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex !== null ? assets[activeIndex] : null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (activeIndex === null) return;
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowLeft") setActiveIndex((index) => (index && index > 0 ? index - 1 : index));
      if (event.key === "ArrowRight")
        setActiveIndex((index) =>
          index !== null && index < assets.length - 1 ? index + 1 : index,
        );
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [activeIndex, assets.length]);

  if (!available) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--surface-sunken)] px-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <X className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-display text-[26px] font-semibold">
            Ce partage n'est plus disponible.
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-muted)]">
            {reason === "expired"
              ? "Le lien a expiré. Demandez un nouveau partage à son auteur."
              : "Le partage a été révoqué par son auteur."}
          </p>
          <Link href="/library" className="mt-5 inline-block">
            <Button variant="primary">Retour à la photothèque</Button>
          </Link>
        </div>
      </main>
    );
  }

  const cover = share.coverAssetId
    ? assets.find((asset) => asset.id === share.coverAssetId) ?? assets[0]
    : assets[0];

  return (
    <main className="min-h-screen bg-[var(--surface-sunken)] pb-16">
      <header className="relative overflow-hidden bg-[#14202b] text-white">
        {cover ? (
          <img
            src={shareFileUrl(workspaceId, share.publicId, cover.id, "preview")}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
        ) : null}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,14,20,0.82),rgba(8,14,20,0.35))]" />
        <div className="relative mx-auto max-w-6xl px-5 py-5 sm:px-8">
          <div className="flex items-center justify-between">
            <Link href="/library" className="flex items-center gap-2 text-[12px] text-white/70 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
              Photothèque
            </Link>
            <div className="flex items-center gap-2">
              {workspaceLogo ? (
                <img src={workspaceLogo} alt="" className="h-7 w-7 rounded-lg object-cover" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-[11px] font-bold">
                  {workspaceName[0]?.toUpperCase()}
                </span>
              )}
              <span className="text-[12px] font-medium text-white/85">{workspaceName}</span>
            </div>
          </div>
          <div className="mt-10 max-w-3xl pb-4">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/55">
              Partage privé
            </p>
            <h1 className="font-display text-[clamp(32px,5vw,56px)] font-semibold leading-[0.98]">
              {share.title}
            </h1>
            {share.description ? (
              <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-white/70">
                {share.description}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[12px] text-white/65">
              <span>
                {share.itemCount} média{share.itemCount > 1 ? "s" : ""}
              </span>
              <span className="h-1 w-1 rounded-full bg-white/35" />
              <span>Partagé par {share.creatorName}</span>
              {share.expiresAt ? (
                <>
                  <span className="h-1 w-1 rounded-full bg-white/35" />
                  <span>
                    Expire le{" "}
                    {new Date(share.expiresAt).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                </>
              ) : null}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {share.allowDownload ? (
                <a href={shareZipUrl(workspaceId, share.publicId)}>
                  <Button variant="primary">
                    <Download className="h-4 w-4" />
                    Télécharger tout
                  </Button>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset, index) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-white"
            >
              <img
                src={shareFileUrl(
                  workspaceId,
                  share.publicId,
                  asset.id,
                  asset.kind === "video" ? "poster" : "thumb",
                )}
                alt={asset.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                loading="lazy"
              />
              <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(0,0,0,0.65))] p-3 text-left">
                <span className="block truncate text-[12px] font-medium text-white">{asset.title}</span>
                <span className="block truncate text-[10px] text-white/65">
                  {asset.locationName ?? "Mayotte"}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {active && activeIndex !== null ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-[rgba(8,12,18,0.92)]">
          <div className="flex items-center justify-between px-4 py-3 text-white/70">
            <span className="text-[11px] tabular-nums">
              {activeIndex + 1} / {assets.length}
            </span>
            <div className="flex items-center gap-2">
              {share.allowDownload ? (
                <a
                  href={shareDownloadUrl(workspaceId, share.publicId, active.id)}
                  className="rounded-lg p-2 hover:bg-white/10 hover:text-white"
                  aria-label="Télécharger"
                >
                  <Download className="h-4 w-4" />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="rounded-lg p-2 hover:bg-white/10 hover:text-white"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-3 pb-4">
            {activeIndex > 0 ? (
              <button
                type="button"
                onClick={() => setActiveIndex(activeIndex - 1)}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white/80 hover:bg-black/55 hover:text-white"
                aria-label="Précédent"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            {active.kind === "video" ? (
              <video
                src={shareFileUrl(workspaceId, share.publicId, active.id, "video")}
                poster={shareFileUrl(workspaceId, share.publicId, active.id, "poster")}
                controls
                className="max-h-[82vh] max-w-full rounded-lg"
              />
            ) : (
              <img
                src={shareFileUrl(workspaceId, share.publicId, active.id, "preview")}
                alt={active.title}
                className="max-h-[82vh] max-w-full rounded-lg object-contain"
              />
            )}
            {activeIndex < assets.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveIndex(activeIndex + 1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white/80 hover:bg-black/55 hover:text-white"
                aria-label="Suivant"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : null}
          </div>
          <div className="border-t border-white/10 px-5 py-3 text-[12px] text-white/70">
            {active.title}
            {active.locationName ? ` · ${active.locationName}` : ""}
          </div>
        </div>
      ) : null}
    </main>
  );
}
