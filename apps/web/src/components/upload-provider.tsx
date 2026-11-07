"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, Upload, X } from "lucide-react";
import { Button } from "@phobos/ui";

type UploadStatus = "queued" | "uploading" | "done" | "error";

interface UploadItem {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: UploadStatus;
  error?: string;
  duplicateOf?: string | null;
}

interface UploadContextValue {
  openPicker: (folderId?: string | null) => void;
  uploadFiles: (files: File[], folderId?: string | null) => void;
  busy: boolean;
}

const UploadContext = createContext<UploadContextValue | null>(null);

export function useUpload() {
  const value = useContext(UploadContext);
  if (!value) throw new Error("useUpload must be used inside UploadProvider");
  return value;
}

export function UploadProvider({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<string | null>(null);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [collapsed, setCollapsed] = useState(false);

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }, []);

  const uploadOne = useCallback(
    async (file: File, folderId: string | null) => {
      const id = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      setItems((current) => [
        ...current,
        { id, name: file.name, size: file.size, progress: 0, status: "uploading" },
      ]);
      const finish = (duplicateOf: string | null = null) => {
        updateItem(id, { progress: 100, status: "done", duplicateOf });
        window.dispatchEvent(new CustomEvent("phobos:assets-changed"));
      };
      const fail = (message: string) => {
        updateItem(id, { status: "error", error: message });
      };

      try {
        const presign = await fetch(
          `/api/v1/workspaces/${workspaceId}/uploads/presign`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              mimeType: file.type || "application/octet-stream",
              sizeBytes: file.size,
              folderId,
            }),
          },
        );
        if (!presign.ok) {
          const body = (await presign.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "L'import a échoué.");
        }
        const presigned = (await presign.json()) as
          | { mode: "local" }
          | { mode: "s3"; assetId: string; uploadUrl: string };

        if (presigned.mode === "s3") {
          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", presigned.uploadUrl);
            xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable) {
                updateItem(id, {
                  progress: Math.round((event.loaded / event.total) * 100),
                });
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) resolve();
              else reject(new Error("L'envoi vers le stockage a échoué."));
            };
            xhr.onerror = () => reject(new Error("Connexion interrompue."));
            xhr.send(file);
          });
          const complete = await fetch(
            `/api/v1/workspaces/${workspaceId}/uploads/${presigned.assetId}/complete`,
            { method: "POST", credentials: "include" },
          );
          if (!complete.ok) {
            const body = (await complete.json().catch(() => ({}))) as { error?: string };
            throw new Error(body.error ?? "Finalisation de l'import impossible.");
          }
          finish();
          return;
        }

        const form = new FormData();
        form.set("file", file);
        if (folderId) form.set("folderId", folderId);
        let duplicateOf: string | null = null;
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", `/api/v1/workspaces/${workspaceId}/uploads`);
          xhr.withCredentials = true;
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              updateItem(id, {
                progress: Math.round((event.loaded / event.total) * 100),
              });
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const body = JSON.parse(xhr.responseText) as {
                  duplicateOf?: string | null;
                };
                duplicateOf = body.duplicateOf ?? null;
              } catch {
                // ignore
              }
              resolve();
            } else {
              let message = "L'import a échoué.";
              try {
                const body = JSON.parse(xhr.responseText) as { error?: string };
                message = body.error ?? message;
              } catch {
                // ignore
              }
              reject(new Error(message));
            }
          };
          xhr.onerror = () => reject(new Error("Connexion interrompue."));
          xhr.send(form);
        });
        finish(duplicateOf);
      } catch (error) {
        fail(error instanceof Error ? error.message : "L'import a échoué.");
      }
    },
    [updateItem, workspaceId],
  );

  const uploadFiles = useCallback(
    (files: File[], folderId: string | null = null) => {
      const accepted = files.filter(
        (file) => file.type.startsWith("image/") || file.type.startsWith("video/"),
      );
      if (accepted.length === 0) return;
      setCollapsed(false);
      for (const file of accepted) uploadOne(file, folderId);
    },
    [uploadOne],
  );

  const openPicker = useCallback((folderId: string | null = null) => {
    folderRef.current = folderId;
    inputRef.current?.click();
  }, []);

  const busy = items.some((item) => item.status === "uploading" || item.status === "queued");
  const doneCount = items.filter((item) => item.status === "done").length;
  const errorCount = items.filter((item) => item.status === "error").length;
  const value = useMemo(
    () => ({ openPicker, uploadFiles, busy }),
    [openPicker, uploadFiles, busy],
  );

  return (
    <UploadContext.Provider value={value}>
      {children}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          uploadFiles(files, folderRef.current);
        }}
      />
      {items.length > 0 ? (
        <div className="fixed inset-x-3 bottom-3 z-40 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[380px]">
          <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-white shadow-[var(--shadow-md)]">
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : errorCount > 0 ? (
                  <X className="h-4 w-4 text-[var(--danger)]" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium">
                  {busy
                    ? "Import en cours"
                    : `${doneCount} média${doneCount > 1 ? "s" : ""} importé${doneCount > 1 ? "s" : ""}`}
                </span>
                <span className="block truncate text-[11px] text-[var(--ink-muted)]">
                  {busy
                    ? `${items.filter((item) => item.status === "done").length} / ${items.length}`
                    : errorCount > 0
                      ? `${errorCount} échec${errorCount > 1 ? "s" : ""}`
                      : "Traitement terminé"}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--ink-subtle)] transition-transform ${collapsed ? "-rotate-90" : ""}`}
              />
            </button>
            {!collapsed ? (
              <div className="border-t border-[var(--border)]">
                <div className="scrollbar-thin max-h-56 overflow-y-auto">
                  {items.map((item) => (
                    <div key={item.id} className="border-b border-[var(--border)] px-4 py-2.5 last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[12px]">{item.name}</span>
                        <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                          {item.status === "done"
                            ? "Prêt"
                            : item.status === "error"
                              ? "Échec"
                              : `${item.progress} %`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--surface-sunken)]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.status === "error" ? "bg-[var(--danger)]" : "bg-[var(--accent)]"
                          }`}
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      {item.duplicateOf && item.status === "done" ? (
                        <p className="mt-1 text-[10px] text-[var(--warning)]">
                          Doublon détecté dans la photothèque.
                        </p>
                      ) : null}
                      {item.error ? (
                        <p className="mt-1 text-[10px] text-[var(--danger)]">{item.error}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setItems([]);
                      router.push("/library");
                    }}
                  >
                    Voir les médias
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setItems([])}
                    disabled={busy}
                  >
                    Fermer
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </UploadContext.Provider>
  );
}
