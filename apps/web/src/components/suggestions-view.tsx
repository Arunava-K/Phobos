"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import type { MeResponse } from "@phobos/core";
import type { SuggestionDto } from "@phobos/api-client";
import { confidenceBand } from "@phobos/core";
import { Badge, Button, cn } from "@phobos/ui";
import { clientApi } from "@/lib/client";
import { thumbUrl } from "@/lib/format";

export function SuggestionsView({
  me,
  initialSuggestions,
  aiEnabled,
}: {
  me: MeResponse;
  initialSuggestions: SuggestionDto[];
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [filter, setFilter] = useState<"all" | "strong">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, SuggestionDto[]>();
    for (const suggestion of suggestions) {
      if (filter === "strong" && confidenceBand(suggestion.confidence) !== "strong") continue;
      const list = map.get(suggestion.assetId) ?? [];
      list.push(suggestion);
      map.set(suggestion.assetId, list);
    }
    return [...map.entries()];
  }, [suggestions, filter]);

  function notify(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  }

  async function decide(ids: string[], decision: "accept" | "reject") {
    setBusy(ids[0] ?? "bulk");
    try {
      if (ids.length === 1) {
        if (decision === "accept") await clientApi.acceptSuggestion(me.workspace.id, ids[0]!);
        else await clientApi.rejectSuggestion(me.workspace.id, ids[0]!);
      } else {
        await clientApi.bulkSuggestions(me.workspace.id, ids, decision);
      }
      setSuggestions((current) => current.filter((item) => !ids.includes(item.id)));
      notify(decision === "accept" ? "Tags ajoutés." : "Suggestions rejetées.");
      router.refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }

  async function backfill() {
    setBusy("backfill");
    try {
      const result = await clientApi.backfillAi(me.workspace.id);
      notify(`${result.queued} média(s) envoyé(s) à l'analyse.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
            Intelligence artificielle
          </p>
          <h1 className="font-display text-[28px] font-semibold leading-tight">Suggestions de tags</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] text-[var(--ink-muted)]">
            L'IA propose des tags à partir du contenu. Vous gardez le dernier mot.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setFilter((value) => (value === "all" ? "strong" : "all"))}
          >
            {filter === "all" ? "Toutes les suggestions" : "Suggestions fortes"}
          </Button>
          <Button variant="primary" onClick={backfill} disabled={busy === "backfill" || !aiEnabled}>
            {busy === "backfill" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Analyser les médias existants
          </Button>
        </div>
      </div>

      {!aiEnabled ? (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-[12.5px] text-[var(--ink-muted)]">
          <Sparkles className="h-4 w-4 text-[var(--ink-subtle)]" />
          L'IA n'est pas activée.
          <Link href="/settings/tags-ai" className="font-medium text-[var(--accent)]">
            Configurer
          </Link>
        </div>
      ) : null}

      {grouped.length === 0 ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-white/55 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-[22px] font-semibold">Aucune suggestion en attente.</h2>
          <p className="mt-1 max-w-md text-[13px] text-[var(--ink-muted)]">
            Importez de nouveaux médias ou lancez une analyse pour faire apparaître des propositions.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {grouped.map(([assetId, items]) => {
            const first = items[0]!;
            return (
              <article
                key={assetId}
                className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white"
              >
                <div className="flex gap-3 p-3">
                  <div className="h-[92px] w-[122px] shrink-0 overflow-hidden rounded-lg bg-[var(--surface-sunken)]">
                    {first.assetKind === "video" ? (
                      <img
                        src={thumbUrl(me.workspace.id, assetId, "poster")}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <img
                        src={thumbUrl(me.workspace.id, assetId, "thumb")}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="truncate text-[13px] font-medium">{first.assetTitle}</h2>
                        <p className="text-[10.5px] text-[var(--ink-muted)]">
                          {items.length} suggestion{items.length > 1 ? "s" : ""} · {first.model}
                        </p>
                      </div>
                      <Badge tone="accent">{first.assetKind === "video" ? "Vidéo" : "Photo"}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {items.map((suggestion) => (
                        <span
                          key={suggestion.id}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--surface-sunken)] px-2 py-1 text-[11px]"
                        >
                          <span className="font-medium">{suggestion.label}</span>
                          <span className="text-[9.5px] text-[var(--ink-subtle)]">
                            {confidenceBand(suggestion.confidence) === "strong" ? "forte" : "moyenne"}
                          </span>
                          <button
                            type="button"
                            onClick={() => decide([suggestion.id], "accept")}
                            disabled={busy === suggestion.id}
                            className="rounded-full p-0.5 text-[var(--success)] hover:bg-white"
                            aria-label={`Accepter ${suggestion.label}`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => decide([suggestion.id], "reject")}
                            disabled={busy === suggestion.id}
                            className="rounded-full p-0.5 text-[var(--ink-subtle)] hover:bg-white hover:text-[var(--danger)]"
                            aria-label={`Rejeter ${suggestion.label}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => decide(items.map((item) => item.id), "reject")}
                    disabled={busy === "bulk"}
                  >
                    Tout rejeter
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => decide(items.map((item) => item.id), "accept")}
                    disabled={busy === "bulk"}
                  >
                    Tout accepter
                  </Button>
                </div>
              </article>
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
