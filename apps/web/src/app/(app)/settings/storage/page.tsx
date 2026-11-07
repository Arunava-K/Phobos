import { formatBytes } from "@phobos/core";
import { currentMe, serverApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function StorageSettingsPage() {
  const me = await currentMe();
  const api = await serverApi();
  const stats = await api.storage(me.workspace.id);
  const percent = Math.min(100, Math.round((stats.usedBytes / stats.quotaBytes) * 100));
  return (
    <div className="space-y-5">
      <div className="rounded-[14px] border border-[var(--border)] bg-white p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
              Stockage utilisé
            </p>
            <p className="mt-1 font-display text-[32px] font-semibold">
              {formatBytes(stats.usedBytes)}
            </p>
            <p className="text-[12px] text-[var(--ink-muted)]">
              sur {formatBytes(stats.quotaBytes)} disponibles
            </p>
          </div>
          <span className="rounded-full bg-[var(--surface-sunken)] px-3 py-1 text-[12px] font-medium">
            {percent} %
          </span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-sunken)]">
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Médias", `${stats.assetCount.toLocaleString("fr-FR")}`],
          ["Originaux", formatBytes(stats.originalBytes)],
          ["Dérivés", formatBytes(stats.renditionBytes)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[14px] border border-[var(--border)] bg-white p-4">
            <p className="text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
              {label}
            </p>
            <p className="mt-1 text-[20px] font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-[14px] border border-[var(--border)] bg-white p-5 text-[12px] leading-relaxed text-[var(--ink-muted)]">
        Les originaux sont conservés intacts. Les vignettes et aperçus sont générés côté serveur.
        Les médias de la corbeille sont purgés après 30 jours.
      </div>
    </div>
  );
}
