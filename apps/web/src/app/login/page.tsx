import Link from "next/link";
import { redirect } from "next/navigation";
import { serverApi } from "@/lib/api";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  let signedIn = false;
  try {
    const api = await serverApi();
    await api.me();
    signedIn = true;
  } catch {
    // Not signed in.
  }
  if (signedIn) redirect("/library");

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#14202b] lg:block">
        <img
          src="/login-forest.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,18,26,0.55)_0%,rgba(10,18,26,0.1)_45%,rgba(10,18,26,0.75)_100%)]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[15px] font-bold">
              P
            </span>
            <span className="text-[17px] font-semibold tracking-tight">Phobos</span>
          </Link>
          <div className="max-w-[620px]">
            <p className="mb-5 text-[12px] font-medium uppercase tracking-[0.2em] text-white/60">
              Photothèque d'entreprise
            </p>
            <h1 className="font-display text-[clamp(42px,4.4vw,68px)] font-semibold leading-[0.95]">
              Tous vos médias.
              <br />
              Une seule
              <br />
              <span className="text-[var(--accent)]">photothèque.</span>
            </h1>
            <p className="mt-6 max-w-[420px] text-[15px] leading-relaxed text-white/70">
              Importez, retrouvez et partagez les photos et vidéos de votre équipe.
              Sans dispersion, sans doublons, sans friction.
            </p>
          </div>
          <div className="flex items-center gap-6 text-[12px] text-white/50">
            <span>Mayotte Tourisme</span>
            <span className="h-1 w-1 rounded-full bg-white/30" />
            <span>Espace privé</span>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[15px] font-bold text-white">
              P
            </span>
            <span className="text-[17px] font-semibold">Phobos</span>
          </div>
          <div className="mb-8">
            <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Connexion
            </p>
            <h2 className="font-display text-[34px] font-semibold leading-tight text-[var(--ink)]">
              Retrouvez tous vos médias.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
              Connectez-vous à la photothèque de votre équipe.
            </p>
          </div>
          <LoginForm nextPath={params.next} />
          <p className="mt-8 text-center text-[12px] text-[var(--ink-subtle)]">
            Accès réservé aux membres de l'espace de travail.
          </p>
        </div>
      </section>
    </main>
  );
}
