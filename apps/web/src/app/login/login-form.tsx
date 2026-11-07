"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button, Input } from "@phobos/ui";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("admin@phobos.local");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Identifiants incorrects.");
      }
      router.push(nextPath && nextPath.startsWith("/") ? nextPath : "/library");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="email" className="text-[13px] font-medium text-[var(--ink)]">
          Adresse e-mail
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="vous@entreprise.fr"
          required
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-[13px] font-medium text-[var(--ink)]">
          Mot de passe
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
          required
        />
      </div>
      {error ? (
        <p className="rounded-lg border border-[#f3c7c2] bg-[#fdf3f1] px-3 py-2 text-[13px] text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        disabled={loading}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {loading ? "Connexion…" : "Se connecter"}
        {!loading ? <ArrowRight className="h-4 w-4" /> : null}
      </Button>
      <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-sunken)] p-3 text-[12px] leading-relaxed text-[var(--ink-muted)]">
        <span className="font-medium text-[var(--ink)]">Compte de démonstration</span>
        <br />
        admin@phobos.local · password123
      </div>
    </form>
  );
}
