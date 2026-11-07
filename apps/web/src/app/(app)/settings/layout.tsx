import { redirect } from "next/navigation";
import { currentMe } from "@/lib/api";
import { SettingsNav } from "@/components/settings-nav";

export const dynamic = "force-dynamic";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const me = await currentMe();
  const canAccess =
    me.capabilities.includes("workspace:manage") ||
    me.capabilities.includes("ai:manage") ||
    me.capabilities.includes("audit:read");
  if (!canAccess) redirect("/library");
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-4">
        <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
          Administration
        </p>
        <h1 className="font-display text-[28px] font-semibold leading-tight">Réglages</h1>
      </div>
      <SettingsNav />
      <div className="pt-6">{children}</div>
    </div>
  );
}
