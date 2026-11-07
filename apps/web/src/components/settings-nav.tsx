"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@phobos/ui";

const items = [
  { href: "/settings/workspace", label: "Espace de travail" },
  { href: "/settings/members", label: "Membres" },
  { href: "/settings/tags-ai", label: "Tags & IA" },
  { href: "/settings/storage", label: "Stockage" },
  { href: "/settings/activity", label: "Journal d'activité" },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-[var(--border)] pb-0">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "shrink-0 border-b-2 px-3 py-2.5 text-[12.5px] font-medium transition-colors",
            pathname === item.href
              ? "border-[var(--accent)] text-[var(--ink)]"
              : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
