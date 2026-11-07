"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import type { MeResponse } from "@phobos/core";
import { Button, Input, Select } from "@phobos/ui";
import { clientApi } from "@/lib/client";

const accents = ["#F4512C", "#2563EB", "#12805C", "#7C3AED", "#14202B"];

export function WorkspaceSettings({ me }: { me: MeResponse }) {
  const router = useRouter();
  const [name, setName] = useState(me.workspace.name);
  const [accent, setAccent] = useState(me.workspace.accent);
  const [locale, setLocale] = useState(me.workspace.locale);
  const [logo, setLogo] = useState(me.workspace.logo ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await clientApi.updateWorkspace(me.workspace.id, {
        name,
        accent,
        locale,
        logo: logo.trim() || null,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <form
        onSubmit={save}
        className="space-y-5 rounded-[14px] border border-[var(--border)] bg-white p-5"
      >
        <div className="space-y-2">
          <label htmlFor="ws-name" className="text-[12px] font-medium">
            Nom de l'espace
          </label>
          <Input id="ws-name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="space-y-2">
          <span className="text-[12px] font-medium">Couleur d'accent</span>
          <div className="flex flex-wrap items-center gap-2">
            {accents.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAccent(value)}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-sm ring-1 ring-[var(--border)]"
                style={{ backgroundColor: value }}
                aria-label={`Accent ${value}`}
              >
                {accent === value ? <Check className="h-3.5 w-3.5 text-white" /> : null}
              </button>
            ))}
            <Input
              value={accent}
              onChange={(event) => setAccent(event.target.value)}
              className="h-8 w-28 font-mono text-[11px]"
              aria-label="Couleur hexadécimale"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="ws-locale" className="text-[12px] font-medium">
            Langue par défaut
          </label>
          <Select id="ws-locale" value={locale} onChange={(event) => setLocale(event.target.value)}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </Select>
        </div>
        <div className="space-y-2">
          <label htmlFor="ws-logo" className="text-[12px] font-medium">
            Logo <span className="font-normal text-[var(--ink-subtle)]">(URL, optionnel)</span>
          </label>
          <Input
            id="ws-logo"
            value={logo}
            onChange={(event) => setLogo(event.target.value)}
            placeholder="https://…"
          />
        </div>
        {error ? <p className="text-[12px] text-[var(--danger)]">{error}</p> : null}
        <div className="flex items-center gap-3 border-t border-[var(--border)] pt-4">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Enregistrer
          </Button>
          {saved ? <span className="text-[12px] text-[var(--success)]">Enregistré</span> : null}
        </div>
      </form>

      <div className="h-fit rounded-[14px] border border-[var(--border)] bg-white p-5">
        <p className="mb-3 text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
          Aperçu
        </p>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[14px] font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              {logo ? <img src={logo} alt="" className="h-full w-full rounded-[10px] object-cover" /> : name[0]?.toUpperCase()}
            </span>
            <div>
              <p className="text-[13px] font-semibold">{name}</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]">Photothèque</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <span className="h-7 flex-1 rounded-md bg-white" />
            <span className="h-7 w-16 rounded-md" style={{ backgroundColor: accent }} />
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-[var(--ink-subtle)]">
          L'accent est utilisé pour les actions primaires, la sélection et les partages.
        </p>
      </div>
    </div>
  );
}
