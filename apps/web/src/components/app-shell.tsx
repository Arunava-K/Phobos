"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  FolderPlus,
  Heart,
  Images,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { FolderDto, MeResponse } from "@phobos/core";
import { formatBytes } from "@phobos/core";
import { Button, cn, Input } from "@phobos/ui";
import { FolderTree } from "./folder-tree";
import { NewFolderDialog } from "./new-folder-dialog";
import { useUpload } from "./upload-provider";

const nav = [
  { href: "/library", label: "Tous les médias", icon: Images },
  { href: "/favorites", label: "Mes favoris", icon: Heart },
  { href: "/shares", label: "Partages actifs", icon: Share2 },
  { href: "/suggestions", label: "Suggestions", icon: Sparkles, badge: true },
] as const;

export function AppShell({
  me,
  folders,
  pendingSuggestions,
  children,
}: {
  me: MeResponse;
  folders: FolderDto[];
  pendingSuggestions: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { openPicker } = useUpload();
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [folderDialog, setFolderDialog] = useState(false);
  const canManage = me.capabilities.includes("workspace:manage");
  const canEdit = me.capabilities.includes("media:edit");
  const canUpload = me.capabilities.includes("media:upload");
  const storagePercent = Math.min(
    100,
    Math.round((me.workspace.usedBytes / me.workspace.quotaBytes) * 100),
  );

  const roleLabels: Record<string, string> = {
    owner: "Propriétaire",
    admin: "Administrateur",
    contributor: "Contributeur",
    viewer: "Lecteur",
  };

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const value = search.trim();
    router.push(value ? `/library?q=${encodeURIComponent(value)}` : "/library");
  }

  async function signOut() {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
    });
    router.push("/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-5 pt-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[15px] font-bold text-white">
          {me.workspace.logo ? (
            <img src={me.workspace.logo} alt="" className="h-full w-full rounded-[10px] object-cover" />
          ) : (
            (me.workspace.name[0] ?? "P").toUpperCase()
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold leading-tight">{me.workspace.name}</p>
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]">
            Photothèque
          </p>
        </div>
      </div>

      <nav className="space-y-0.5 px-2.5">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium transition-colors",
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{item.label}</span>
              {"badge" in item && item.badge && pendingSuggestions > 0 ? (
                <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                  {pendingSuggestions > 99 ? "99+" : pendingSuggestions}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 flex items-center justify-between px-4">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
          Dossiers
        </p>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setFolderDialog(true)}
            className="rounded-md p-1 text-[var(--ink-subtle)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]"
            aria-label="Nouveau dossier"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      <div className="scrollbar-thin mt-1 flex-1 overflow-y-auto px-2.5 pb-4">
        <FolderTree folders={folders} />
      </div>

      <div className="border-t border-[var(--border)] px-4 py-3">
        <Link
          href="/trash"
          className={cn(
            "mb-2 flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[11.5px] text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]",
            pathname === "/trash" && "bg-[var(--accent-soft)] text-[var(--accent)]",
          )}
        >
          <X className="h-3.5 w-3.5" />
          Corbeille
        </Link>
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between text-[10.5px] text-[var(--ink-muted)]">
            <span>Stockage</span>
            <span>{storagePercent} %</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${storagePercent}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[var(--ink-subtle)]">
            {formatBytes(me.workspace.usedBytes)} sur {formatBytes(me.workspace.quotaBytes)}
          </p>
        </div>
        {canManage ? (
          <Link
            href="/settings/workspace"
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[11.5px] text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]",
              pathname.startsWith("/settings") && "bg-[var(--accent-soft)] text-[var(--accent)]",
            )}
          >
            <Settings className="h-3.5 w-3.5" />
            Réglages
          </Link>
        ) : null}
        <div className="relative mt-2">
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-[var(--surface-sunken)]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ink)] text-[10px] font-semibold text-white">
              {me.user.name
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium">{me.user.name}</span>
              <span className="block truncate text-[10px] text-[var(--ink-subtle)]">
                {roleLabels[me.role] ?? me.role}
              </span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-subtle)]" />
          </button>
          {menuOpen ? (
            <div className="absolute bottom-full left-0 mb-2 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-white p-1 shadow-[var(--shadow-md)]">
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Se déconnecter
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen bg-[var(--surface-sunken)]"
      style={{ ["--accent" as string]: me.workspace.accent }}
    >
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] border-r border-[var(--border)] bg-white lg:block">
        {sidebar}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[rgba(10,14,20,0.5)]"
            onClick={() => setMobileOpen(false)}
            aria-label="Fermer le menu"
          />
          <aside className="relative h-full w-[280px] border-r border-[var(--border)] bg-white shadow-xl">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-[232px]">
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-white/95 backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              type="button"
              className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={submitSearch} className="relative min-w-0 flex-1 sm:max-w-[480px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un média, un lieu, un tag…"
                className="h-9 pl-9 pr-14 text-[13px]"
                aria-label="Rechercher"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--border)] px-1.5 py-0.5 text-[9.5px] text-[var(--ink-subtle)]">
                /
              </span>
            </form>
            <div className="ml-auto flex items-center gap-2">
              {canUpload ? (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => openPicker()}
                    className="hidden sm:inline-flex"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importer
                  </Button>
                  <button
                    type="button"
                    onClick={() => openPicker()}
                    className="rounded-lg bg-[var(--accent)] p-2 text-white sm:hidden"
                    aria-label="Importer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </>
              ) : null}
              <span className="hidden h-7 w-px bg-[var(--border)] sm:block" />
              <span className="hidden items-center gap-2 sm:flex">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ink)] text-[10px] font-semibold text-white">
                  {me.user.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")
                    .toUpperCase()}
                </span>
              </span>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border)] bg-white px-2 py-1 lg:hidden">
        {[
          { href: "/library", label: "Médias", icon: Images },
          { href: "/shares", label: "Partages", icon: Share2 },
          { href: "/suggestions", label: "Suggestions", icon: Sparkles },
          { href: "/settings/workspace", label: "Compte", icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 rounded-lg py-2 text-[9.5px] font-medium",
                active ? "text-[var(--accent)]" : "text-[var(--ink-muted)]",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <NewFolderDialog
        open={folderDialog}
        onClose={() => setFolderDialog(false)}
        me={me}
        folders={folders}
      />
    </div>
  );
}
