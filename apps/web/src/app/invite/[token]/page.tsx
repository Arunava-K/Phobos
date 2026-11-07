import Link from "next/link";
import { currentMe, serverApi } from "@/lib/api";
import { InviteForm } from "./invite-form";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const api = await serverApi();
  let invite;
  try {
    invite = await api.inviteInfo(token);
  } catch {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--surface-sunken)] px-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center">
          <h1 className="font-display text-[26px] font-semibold">Invitation invalide.</h1>
          <p className="mt-2 text-[13px] text-[var(--ink-muted)]">
            Ce lien a expiré ou a déjà été utilisé. Demandez une nouvelle invitation.
          </p>
          <Link href="/login" className="mt-5 inline-block text-[13px] font-medium text-[var(--accent)]">
            Aller à la connexion
          </Link>
        </div>
      </main>
    );
  }

  let me = null;
  try {
    me = await currentMe();
  } catch {
    me = null;
  }

  const roleLabels: Record<string, string> = {
    admin: "administrateur",
    contributor: "contributeur",
    viewer: "lecteur",
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-sunken)] px-6 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-[var(--accent)] text-[16px] font-bold text-white">
            P
          </span>
          <div>
            <p className="text-[15px] font-semibold">Phobos</p>
            <p className="text-[11px] text-[var(--ink-subtle)]">Photothèque d'entreprise</p>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm sm:p-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            Invitation
          </p>
          <h1 className="mt-2 font-display text-[28px] font-semibold leading-tight">
            Rejoignez {invite.workspaceName}
          </h1>
          <p className="mt-2 mb-5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
            Vous êtes invité en tant que{" "}
            <strong className="text-[var(--ink)]">
              {roleLabels[invite.role] ?? invite.role}
            </strong>{" "}
            à la photothèque de l'équipe.
          </p>
          <InviteForm
            token={token}
            email={invite.email}
            workspaceName={invite.workspaceName}
            currentEmail={me?.user.email ?? null}
          />
        </div>
      </div>
    </main>
  );
}
