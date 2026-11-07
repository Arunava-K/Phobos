"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button, Input } from "@phobos/ui";
import { clientApi } from "@/lib/client";

export function InviteForm({
  token,
  email,
  workspaceName,
  currentEmail,
}: {
  token: string;
  email: string;
  workspaceName: string;
  currentEmail?: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = Boolean(currentEmail);

  async function acceptExisting() {
    setLoading(true);
    setError(null);
    try {
      await clientApi.acceptInvite(token);
      router.push("/library");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de rejoindre l'espace.");
    } finally {
      setLoading(false);
    }
  }

  async function signUpAndAccept(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Création du compte impossible.");
      }
      await clientApi.acceptInvite(token);
      router.push("/library");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de rejoindre l'espace.");
    } finally {
      setLoading(false);
    }
  }

  if (signedIn) {
    return (
      <div className="space-y-4">
        {currentEmail?.toLowerCase() === email.toLowerCase() ? (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Vous êtes connecté en tant que <strong>{currentEmail}</strong>. Acceptez l'invitation
              pour rejoindre <strong>{workspaceName}</strong>.
            </p>
            <Button variant="primary" size="lg" className="w-full" onClick={acceptExisting} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Rejoindre l'espace
            </Button>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Cette invitation est destinée à <strong>{email}</strong>, mais vous êtes connecté en
              tant que <strong>{currentEmail}</strong>.
            </p>
            <Link href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}>
              <Button variant="secondary" className="w-full">
                Changer de compte
              </Button>
            </Link>
          </div>
        )}
        {error ? <p className="text-[12px] text-[var(--danger)]">{error}</p> : null}
      </div>
    );
  }

  return (
    <form onSubmit={signUpAndAccept} className="space-y-4">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2 text-[12px] text-[var(--ink-muted)]">
        Invitation pour <strong className="text-[var(--ink)]">{email}</strong>
      </div>
      <div className="space-y-1.5">
        <label className="text-[12px] font-medium" htmlFor="invite-name">
          Votre nom
        </label>
        <Input
          id="invite-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Camille Roux"
          required
        />
      </div>
      <div className="space-y-1.5">
        <label className="text-[12px] font-medium" htmlFor="invite-password">
          Choisir un mot de passe
        </label>
        <Input
          id="invite-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="8 caractères minimum"
          minLength={8}
          required
        />
      </div>
      {error ? <p className="text-[12px] text-[var(--danger)]">{error}</p> : null}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Créer mon compte et rejoindre
      </Button>
      <p className="text-center text-[12px] text-[var(--ink-muted)]">
        Déjà un compte ?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
          className="font-medium text-[var(--accent)]"
        >
          Se connecter
        </Link>
      </p>
    </form>
  );
}
