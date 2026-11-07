"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Folder } from "lucide-react";
import type { FolderDto } from "@phobos/core";
import { cn } from "@phobos/ui";

function FolderNode({
  folder,
  depth,
}: {
  folder: FolderDto;
  depth: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const isActive = pathname === `/folders/${folder.id}`;
  const hasChildren = folder.children.length > 0;
  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-lg pr-2 transition-colors",
          isActive ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "hover:bg-[var(--surface-sunken)]",
        )}
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
      >
        <button
          type="button"
          aria-label={open ? "Replier" : "Déplier"}
          className={cn(
            "flex h-7 w-5 shrink-0 items-center justify-center rounded text-[var(--ink-subtle)]",
            !hasChildren && "invisible",
          )}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-90")} />
        </button>
        <Link
          href={`/folders/${folder.id}`}
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5"
        >
          <Folder className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="truncate text-[12.5px] font-medium">{folder.name}</span>
        </Link>
        <span className="text-[10.5px] tabular-nums text-[var(--ink-subtle)]">
          {folder.assetCount > 0 ? folder.assetCount : ""}
        </span>
      </div>
      {open && hasChildren ? (
        <div>
          {folder.children.map((child) => (
            <FolderNode key={child.id} folder={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function FolderTree({ folders }: { folders: FolderDto[] }) {
  if (folders.length === 0) {
    return <p className="px-2 py-1 text-[11.5px] text-[var(--ink-subtle)]">Aucun dossier.</p>;
  }
  return (
    <div className="space-y-0.5">
      {folders.map((folder) => (
        <FolderNode key={folder.id} folder={folder} depth={0} />
      ))}
    </div>
  );
}
