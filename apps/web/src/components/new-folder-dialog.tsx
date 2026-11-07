"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FolderDto, MeResponse } from "@phobos/core";
import { Button, Input, Select } from "@phobos/ui";
import { clientApi } from "@/lib/client";
import { Modal } from "./modal";

function flatten(folders: FolderDto[], depth = 0): Array<{ id: string; name: string; depth: number }> {
  return folders.flatMap((folder) => [
    { id: folder.id, name: folder.name, depth },
    ...flatten(folder.children, depth + 1),
  ]);
}

export function NewFolderDialog({
  open,
  onClose,
  me,
  folders,
}: {
  open: boolean;
  onClose: () => void;
  me: MeResponse;
  folders: FolderDto[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = flatten(folders);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await clientApi.createFolder(me.workspace.id, {
        name,
        parentId: parentId || null,
      });
      setName("");
      setParentId("");
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nouveau dossier">
      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <div className="space-y-2">
          <label className="text-[13px] font-medium" htmlFor="folder-name">
            Nom du dossier
          </label>
          <Input
            id="folder-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Vidéos promotionnelles"
            autoFocus
            required
          />
        </div>
        <div className="space-y-2">
          <label className="text-[13px] font-medium" htmlFor="folder-parent">
            Dossier parent
          </label>
          <Select
            id="folder-parent"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">Racine</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {"— ".repeat(option.depth)}
                {option.name}
              </option>
            ))}
          </Select>
        </div>
        {error ? <p className="text-[12px] text-[var(--danger)]">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button type="submit" variant="primary" disabled={loading || !name.trim()}>
            {loading ? "Création…" : "Créer le dossier"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
