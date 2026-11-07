import { currentMe, serverApi } from "@/lib/api";

export const dynamic = "force-dynamic";

const actionLabels: Record<string, string> = {
  "asset.uploaded": "a importé un média",
  "asset.updated": "a modifié un média",
  "asset.trashed": "a déplacé un média dans la corbeille",
  "asset.restored": "a restauré un média",
  "folder.created": "a créé un dossier",
  "folder.updated": "a modifié un dossier",
  "folder.deleted": "a supprimé un dossier",
  "share.created": "a créé un partage",
  "share.revoked": "a révoqué un partage",
  "member.invited": "a invité un membre",
  "member.role_updated": "a changé un rôle",
  "member.removed": "a retiré un membre",
  "ai.settings.updated": "a modifié les réglages IA",
  "ai.suggestion.accept": "a accepté une suggestion",
  "ai.suggestion.reject": "a rejeté une suggestion",
  "workspace.updated": "a modifié l'espace de travail",
};

export default async function ActivityPage() {
  const me = await currentMe();
  const api = await serverApi();
  const response = await api.activity(me.workspace.id);
  const items = response.items as Array<{
    id: string;
    action: string;
    actorName: string | null;
    targetType: string | null;
    createdAt: string;
    metadata: Record<string, unknown> | null;
  }>;
  return (
    <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white">
      <div className="border-b border-[var(--border)] px-5 py-3">
        <h2 className="text-[14px] font-semibold">Journal d'activité</h2>
        <p className="text-[11px] text-[var(--ink-muted)]">Les dernières actions de l'espace.</p>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-10 text-center text-[12.5px] text-[var(--ink-muted)]">
          Aucune activité pour l'instant.
        </p>
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-3 border-b border-[var(--border)] px-5 py-3 last:border-0"
          >
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px]">
                <span className="font-medium">{item.actorName ?? "Système"}</span>{" "}
                {actionLabels[item.action] ?? item.action}
              </p>
              {item.metadata?.title ? (
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                  {String(item.metadata.title)}
                </p>
              ) : null}
            </div>
            <time className="shrink-0 text-[10.5px] text-[var(--ink-subtle)]">
              {new Date(item.createdAt).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
        ))
      )}
    </div>
  );
}
