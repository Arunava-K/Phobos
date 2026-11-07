"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Sparkles } from "lucide-react";
import type { MeResponse } from "@phobos/core";
import type { AiSettings } from "@phobos/api-client";
import { Badge, Button, Input, Select } from "@phobos/ui";
import { clientApi } from "@/lib/client";

export function AiSettingsView({
  me,
  initialSettings,
}: {
  me: MeResponse;
  initialSettings: AiSettings;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [provider, setProvider] = useState(initialSettings.provider);
  const [minConfidence, setMinConfidence] = useState(initialSettings.minConfidence);
  const [autoApply, setAutoApply] = useState(
    initialSettings.autoApplyThreshold === null ? "" : String(initialSettings.autoApplyThreshold),
  );
  const [saving, setSaving] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState({
    key: "",
    labelFr: "",
    labelEn: "",
    promptEn: "",
    category: "Nature",
    threshold: "0.55",
  });
  const canManage = me.capabilities.includes("ai:manage");

  function notify(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const updated = await clientApi.updateAiSettings(me.workspace.id, {
        enabled,
        provider,
        minConfidence,
        autoApplyThreshold: autoApply === "" ? null : Number(autoApply),
      });
      setSettings(updated);
      notify("Réglages enregistrés.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function backfill() {
    setBackfilling(true);
    try {
      const result = await clientApi.backfillAi(me.workspace.id);
      notify(`${result.queued} média(s) envoyé(s) à l'analyse.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBackfilling(false);
    }
  }

  async function toggleLabel(label: AiSettings["taxonomy"][number]) {
    try {
      await clientApi.updateTaxonomy(me.workspace.id, {
        key: label.key,
        labelFr: label.labelFr,
        labelEn: label.labelEn,
        promptEn: label.promptEn,
        category: label.category,
        threshold: label.threshold,
        active: !label.active,
      });
      setSettings((current) => ({
        ...current,
        taxonomy: current.taxonomy.map((entry) =>
          entry.key === label.key ? { ...entry, active: !entry.active } : entry,
        ),
      }));
      router.refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function addLabel(event: React.FormEvent) {
    event.preventDefault();
    try {
      await clientApi.updateTaxonomy(me.workspace.id, {
        key: newLabel.key,
        labelFr: newLabel.labelFr,
        labelEn: newLabel.labelEn,
        promptEn: newLabel.promptEn,
        category: newLabel.category,
        threshold: Number(newLabel.threshold),
        active: true,
      });
      notify("Label ajouté.");
      setNewLabel({ key: "", labelFr: "", labelEn: "", promptEn: "", category: "Nature", threshold: "0.55" });
      router.refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[14px] border border-[var(--border)] bg-white p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-[14px] font-semibold">Tagging automatique</h2>
              <Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Activé" : "Désactivé"}</Badge>
            </div>
            <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-[var(--ink-muted)]">
              L'IA analyse les images et les images clés des vidéos pour proposer des tags.
              Les suggestions ne sont jamais appliquées sans validation, sauf si vous activez un seuil.
            </p>
          </div>
          <label className="flex items-center gap-2 text-[12px]">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
              disabled={!canManage}
            />
            Activer
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-[11.5px] font-medium">Fournisseur</span>
            <Select
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
              disabled={!canManage}
            >
              <option value="local">Local — SigLIP/CLIP (recommandé)</option>
              <option value="stub">Démo — règles sur les métadonnées</option>
              <option value="disabled">Désactivé</option>
            </Select>
          </label>
          <label className="space-y-1.5">
            <span className="text-[11.5px] font-medium">Confiance minimale</span>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0.3"
                max="1"
                step="0.01"
                value={minConfidence}
                onChange={(event) => setMinConfidence(Number(event.target.value))}
                className="flex-1 accent-[var(--accent)]"
                disabled={!canManage}
              />
              <span className="w-10 text-right text-[12px] tabular-nums">
                {Math.round(minConfidence * 100)} %
              </span>
            </div>
          </label>
          <label className="space-y-1.5">
            <span className="text-[11.5px] font-medium">Appliquer automatiquement au-dessus de</span>
            <Input
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={autoApply}
              onChange={(event) => setAutoApply(event.target.value)}
              placeholder="Désactivé"
              disabled={!canManage}
            />
            <span className="block text-[10.5px] text-[var(--ink-subtle)]">
              Laissez vide pour toujours demander une validation.
            </span>
          </label>
          <div className="flex items-end">
            <Button variant="secondary" onClick={backfill} disabled={backfilling || !enabled}>
              {backfilling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Analyser les médias existants
            </Button>
          </div>
        </div>
        {error ? <p className="mt-3 text-[12px] text-[var(--danger)]">{error}</p> : null}
        <div className="mt-4 flex items-center gap-3 border-t border-[var(--border)] pt-4">
          <Button variant="primary" onClick={save} disabled={saving || !canManage}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Enregistrer
          </Button>
          <span className="text-[11px] text-[var(--ink-subtle)]">
            Modèle : {settings.provider === "local" ? "SigLIP/CLIP local" : settings.provider === "stub" ? "Stub de démonstration" : "—"}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
          <div>
            <h2 className="text-[14px] font-semibold">Taxonomie</h2>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {settings.taxonomy.length} labels · français et anglais
            </p>
          </div>
        </div>
        <div className="scrollbar-thin max-h-[520px] overflow-y-auto">
          <table className="w-full text-left text-[11.5px]">
            <thead className="sticky top-0 bg-[var(--surface-sunken)] text-[10px] uppercase tracking-wide text-[var(--ink-subtle)]">
              <tr>
                <th className="px-4 py-2 font-medium">Label</th>
                <th className="px-4 py-2 font-medium">Catégorie</th>
                <th className="px-4 py-2 font-medium">Seuil</th>
                <th className="px-4 py-2 font-medium">Actif</th>
              </tr>
            </thead>
            <tbody>
              {settings.taxonomy.map((label) => (
                <tr key={label.id} className="border-t border-[var(--border)]">
                  <td className="px-4 py-2">
                    <span className="font-medium">{label.labelFr}</span>
                    <span className="ml-2 text-[10px] text-[var(--ink-subtle)]">{label.labelEn}</span>
                  </td>
                  <td className="px-4 py-2 text-[var(--ink-muted)]">{label.category}</td>
                  <td className="px-4 py-2 tabular-nums text-[var(--ink-muted)]">
                    {Math.round(label.threshold * 100)} %
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      checked={label.active}
                      onChange={() => toggleLabel(label)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                      disabled={!canManage}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {canManage ? (
        <form onSubmit={addLabel} className="rounded-[14px] border border-[var(--border)] bg-white p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[14px] font-semibold">
            <Plus className="h-4 w-4" /> Ajouter un label
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              placeholder="Clé (ex. volcano)"
              value={newLabel.key}
              onChange={(event) => setNewLabel({ ...newLabel, key: event.target.value })}
              required
            />
            <Input
              placeholder="Catégorie"
              value={newLabel.category}
              onChange={(event) => setNewLabel({ ...newLabel, category: event.target.value })}
              required
            />
            <Input
              placeholder="Label français"
              value={newLabel.labelFr}
              onChange={(event) => setNewLabel({ ...newLabel, labelFr: event.target.value })}
              required
            />
            <Input
              placeholder="Label anglais"
              value={newLabel.labelEn}
              onChange={(event) => setNewLabel({ ...newLabel, labelEn: event.target.value })}
              required
            />
            <Input
              placeholder="Prompt anglais (ex. a volcano landscape)"
              value={newLabel.promptEn}
              onChange={(event) => setNewLabel({ ...newLabel, promptEn: event.target.value })}
              required
              className="sm:col-span-2"
            />
            <Input
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={newLabel.threshold}
              onChange={(event) => setNewLabel({ ...newLabel, threshold: event.target.value })}
              required
            />
            <Button type="submit" variant="secondary">
              Ajouter le label
            </Button>
          </div>
        </form>
      ) : null}

      {toast ? (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2 text-[12px] font-medium text-white shadow-lg lg:bottom-6">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
