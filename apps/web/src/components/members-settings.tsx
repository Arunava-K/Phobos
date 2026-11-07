"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Mail, UserMinus } from "lucide-react";
import type { MeResponse } from "@phobos/core";
import { Badge, Button, Input, Select } from "@phobos/ui";
import { clientApi } from "@/lib/client";

interface Member {
  id: string;
  userId: string;
  role: string;
  status: string;
  name: string;
  email: string;
  createdAt: string;
}

interface Invitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  acceptedAt: string | null;
}

const roleLabels: Record<string, string> = {
  owner: "Propriétaire",
  admin: "Administrateur",
  contributor: "Contributeur",
  viewer: "Lecteur",
};

export function MembersSettings({
  me,
  initialMembers,
  initialInvitations,
}: {
  me: MeResponse;
  initialMembers: Member[];
  initialInvitations: Invitation[];
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contributor");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const canManage = me.capabilities.includes("members:manage");

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await clientApi.invite(me.workspace.id, { email, role });
      setInviteUrl(response.inviteUrl);
      setEmail("");
      setToast("Invitation créée.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invitation impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member: Member, value: string) {
    try {
      await clientApi.updateMember(me.workspace.id, member.id, value);
      setMembers((current) =>
        current.map((entry) => (entry.id === member.id ? { ...entry, role: value } : entry)),
      );
      setToast("Rôle mis à jour.");
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function remove(member: Member) {
    if (!window.confirm(`Retirer ${member.name} de l'espace ?`)) return;
    try {
      await clientApi.removeMember(me.workspace.id, member.id);
      setMembers((current) => current.filter((entry) => entry.id !== member.id));
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <form onSubmit={invite} className="rounded-[14px] border border-[var(--border)] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Mail className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[14px] font-semibold">Inviter un membre</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="prenom@entreprise.fr"
              required
              className="flex-1"
            />
            <Select value={role} onChange={(event) => setRole(event.target.value)} className="sm:w-40">
              <option value="contributor">Contributeur</option>
              <option value="admin">Administrateur</option>
              <option value="viewer">Lecteur</option>
            </Select>
            <Button type="submit" variant="primary" disabled={busy || !email.trim()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Envoyer l'invitation
            </Button>
          </div>
          {error ? <p className="mt-2 text-[12px] text-[var(--danger)]">{error}</p> : null}
          {inviteUrl ? (
            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] p-3">
              <p className="mb-1 text-[10.5px] font-medium uppercase tracking-wide text-[var(--ink-subtle)]">
                Lien d'invitation
              </p>
              <div className="flex gap-2">
                <Input readOnly value={inviteUrl} className="h-8 font-mono text-[11px]" />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigator.clipboard.writeText(inviteUrl)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copier
                </Button>
              </div>
            </div>
          ) : null}
        </form>
      ) : null}

      <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white">
        <div className="border-b border-[var(--border)] px-5 py-3">
          <h2 className="text-[14px] font-semibold">Membres ({members.length})</h2>
        </div>
        {members.map((member) => (
          <div
            key={member.id}
            className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-5 py-3 last:border-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ink)] text-[10px] font-semibold text-white">
              {member.name
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium">{member.name}</p>
              <p className="truncate text-[10.5px] text-[var(--ink-muted)]">{member.email}</p>
            </div>
            <Badge tone={member.status === "active" ? "success" : "neutral"}>
              {member.status === "active" ? "Actif" : member.status}
            </Badge>
            {canManage && member.role !== "owner" && member.userId !== me.user.id ? (
              <Select
                value={member.role}
                onChange={(event) => changeRole(member, event.target.value)}
                className="h-8 w-36 text-[11.5px]"
              >
                <option value="admin">Administrateur</option>
                <option value="contributor">Contributeur</option>
                <option value="viewer">Lecteur</option>
              </Select>
            ) : (
              <span className="text-[11.5px] text-[var(--ink-muted)]">
                {roleLabels[member.role] ?? member.role}
              </span>
            )}
            {canManage && member.role !== "owner" && member.userId !== me.user.id ? (
              <button
                type="button"
                onClick={() => remove(member)}
                className="rounded-md p-1.5 text-[var(--ink-subtle)] hover:bg-[var(--surface-sunken)] hover:text-[var(--danger)]"
                aria-label="Retirer"
              >
                <UserMinus className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        ))}
      </div>

      {invitations.length > 0 ? (
        <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white">
          <div className="border-b border-[var(--border)] px-5 py-3">
            <h2 className="text-[14px] font-semibold">Invitations en attente</h2>
          </div>
          {invitations.map((invitation) => (
            <div
              key={invitation.id}
              className="flex items-center gap-3 border-b border-[var(--border)] px-5 py-3 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px]">{invitation.email}</p>
                <p className="text-[10.5px] text-[var(--ink-muted)]">
                  {roleLabels[invitation.role] ?? invitation.role} · expire le{" "}
                  {new Date(invitation.expiresAt).toLocaleDateString("fr-FR")}
                </p>
              </div>
              <Badge tone="warning">En attente</Badge>
            </div>
          ))}
        </div>
      ) : null}

      {toast ? (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2 text-[12px] font-medium text-white shadow-lg lg:bottom-6">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
