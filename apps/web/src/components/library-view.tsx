"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  Check,
  FolderInput,
  Grid2X2,
  ImagePlus,
  List,
  Loader2,
  MoveRight,
  Search,
  Share2,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AssetDto, AssetQuery, FolderDto, MeResponse, TagDto } from "@phobos/core";
import { Button, Input, Select, cn } from "@phobos/ui";
import { clientApi } from "@/lib/client";
import { MediaCard } from "./media-card";
import { AssetDetail } from "./asset-detail";
import { ShareModal } from "./share-modal";
import { Modal } from "./modal";
import { useUpload } from "./upload-provider";

interface LibraryViewProps {
  me: MeResponse;
  title: string;
  description?: string;
  fixed?: { folderId?: string; favorite?: boolean; trash?: boolean };
  groupByDate?: boolean;
  initialAssets: AssetDto[];
  initialTotal: number;
  initialCursor: string | null;
  initialQuery: Partial<AssetQuery>;
  tags: TagDto[];
  places: string[];
  years: number[];
  folders: FolderDto[];
}

function monthLabel(value: string | null) {
  const date = value ? new Date(value) : new Date();
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(date);
}

function flattenFolders(folders: FolderDto[], depth = 0): Array<{ id: string; name: string; depth: number }> {
  return folders.flatMap((folder) => [
    { id: folder.id, name: folder.name, depth },
    ...flattenFolders(folder.children, depth + 1),
  ]);
}

export function LibraryView({
  me,
  title,
  description,
  fixed,
  groupByDate = false,
  initialAssets,
  initialTotal,
  initialCursor,
  initialQuery,
  tags,
  places,
  years,
  folders,
}: LibraryViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { openPicker, uploadFiles } = useUpload();
  const [assets, setAssets] = useState(initialAssets);
  const [total, setTotal] = useState(initialTotal);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState(initialQuery.q ?? "");
  const [type, setType] = useState(initialQuery.type ?? "");
  const [tag, setTag] = useState(initialQuery.tag ?? "");
  const [place, setPlace] = useState(initialQuery.place ?? "");
  const [year, setYear] = useState(initialQuery.year ? String(initialQuery.year) : "");
  const [sort, setSort] = useState<AssetQuery["sort"]>(initialQuery.sort ?? "newest");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareAssets, setShareAssets] = useState<AssetDto[]>([]);
  const [moveOpen, setMoveOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [moveFolder, setMoveFolder] = useState("");
  const [bulkTags, setBulkTags] = useState("");
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const dragDepth = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const canUpload = me.capabilities.includes("media:upload");
  const canEdit = me.capabilities.includes("media:edit");
  const canShare = me.capabilities.includes("shares:create");

  const showToast = useCallback((text: string, tone: "success" | "error" = "success") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 2600);
  }, []);

  const params = useMemo<Partial<AssetQuery>>(
    () => ({
      ...(q ? { q } : {}),
      ...(type ? { type: type as "image" | "video" } : {}),
      ...(tag ? { tag } : {}),
      ...(place ? { place } : {}),
      ...(year ? { year: Number(year) } : {}),
      ...(fixed?.folderId ? { folderId: fixed.folderId } : {}),
      ...(fixed?.favorite ? { favorite: "true" as const } : {}),
      ...(fixed?.trash ? { trash: "true" as const } : {}),
      sort: sort as AssetQuery["sort"],
      limit: 48,
    }),
    [q, type, tag, place, year, sort, fixed],
  );

  const hasFilters = Boolean(q || type || tag || place || year);

  const loadFirst = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      try {
        const response = await clientApi.listAssets(me.workspace.id, params);
        setAssets(response.items);
        setTotal(response.total);
        setCursor(response.nextCursor);
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Chargement impossible.", "error");
      } finally {
        setLoading(false);
      }
    },
    [me.workspace.id, params, showToast],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFirst(assets.length === 0);
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (type) search.set("type", type);
    if (tag) search.set("tag", tag);
    if (place) search.set("place", place);
    if (year) search.set("year", year);
    if (sort !== "newest") search.set("sort", sort);
    window.history.replaceState(null, "", `${pathname}${search.toString() ? `?${search}` : ""}`);
  }, [q, type, tag, place, year, sort, pathname]);

  useEffect(() => {
    const handler = () => void loadFirst(false);
    window.addEventListener("phobos:assets-changed", handler);
    return () => window.removeEventListener("phobos:assets-changed", handler);
  }, [loadFirst]);

  useEffect(() => {
    const processing = assets.some(
      (asset) =>
        asset.status === "processing" ||
        asset.status === "uploading" ||
        asset.aiStatus === "processing" ||
        asset.aiStatus === "pending",
    );
    if (!processing) return;
    const timer = setInterval(() => void loadFirst(false), 3000);
    return () => clearInterval(timer);
  }, [assets, loadFirst]);

  useEffect(() => {
    if (!sentinel.current || !cursor) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore && cursor) {
          void loadMore();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, loadingMore]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await clientApi.listAssets(me.workspace.id, {
        ...params,
        cursor,
      });
      setAssets((current) => [...current, ...response.items]);
      setCursor(response.nextCursor);
      setTotal(response.total);
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  }

  const grouped = useMemo(() => {
    if (!groupByDate) return [{ key: "all", label: "", items: assets }];
    const groups = new Map<string, AssetDto[]>();
    for (const asset of assets) {
      const key = monthLabel(asset.capturedAt ?? asset.createdAt);
      const list = groups.get(key) ?? [];
      list.push(asset);
      groups.set(key, list);
    }
    return [...groups.entries()].map(([key, items]) => ({ key, label: key, items }));
  }, [assets, groupByDate]);

  const selectedAssets = useMemo(
    () => assets.filter((asset) => selected.has(asset.id)),
    [assets, selected],
  );
  const activeAsset = useMemo(
    () => assets.find((asset) => asset.id === activeId) ?? null,
    [assets, activeId],
  );

  function toggleSelect(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openShare(list: AssetDto[]) {
    if (list.length === 0) return;
    setShareAssets(list);
    setShareOpen(true);
  }

  async function favorite(id: string) {
    setAssets((current) =>
      current.map((asset) =>
        asset.id === id ? { ...asset, favorite: !asset.favorite } : asset,
      ),
    );
    try {
      await clientApi.toggleFavorite(me.workspace.id, id);
    } catch {
      void loadFirst(false);
    }
  }

  async function downloadSelection() {
    if (selected.size === 0) return;
    try {
      const response = await fetch(
        `/api/v1/workspaces/${me.workspace.id}/assets/zip`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetIds: [...selected] }),
        },
      );
      if (!response.ok) throw new Error("Téléchargement impossible.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "selection-phobos.zip";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Téléchargement impossible.", "error");
    }
  }

  async function deleteSelection() {
    if (selected.size === 0) return;
    if (!window.confirm(`Déplacer ${selected.size} média(s) dans la corbeille ?`)) return;
    try {
      for (const id of selected) await clientApi.deleteAsset(me.workspace.id, id);
      setSelected(new Set());
      showToast("Médias déplacés dans la corbeille.");
      void loadFirst(false);
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Suppression impossible.", "error");
    }
  }

  async function restoreSelection() {
    if (selected.size === 0) return;
    try {
      for (const id of selected) await clientApi.restoreAsset(me.workspace.id, id);
      setSelected(new Set());
      showToast("Médias restaurés.");
      void loadFirst(false);
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Restauration impossible.", "error");
    }
  }

  async function applyMove() {
    if (!moveFolder || selected.size === 0) return;
    try {
      for (const id of selected) {
        await clientApi.updateAsset(me.workspace.id, id, { folderId: moveFolder });
      }
      setMoveOpen(false);
      setSelected(new Set());
      setMoveFolder("");
      showToast("Médias déplacés.");
      void loadFirst(false);
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Déplacement impossible.", "error");
    }
  }

  async function applyTags() {
    const names = bulkTags.split(",").map((value) => value.trim()).filter(Boolean);
    if (names.length === 0 || selected.size === 0) return;
    try {
      await clientApi.bulkTag(me.workspace.id, [...selected], names);
      setTagOpen(false);
      setBulkTags("");
      setSelected(new Set());
      showToast("Tags ajoutés.");
      void loadFirst(false);
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Ajout impossible.", "error");
    }
  }

  function clearFilters() {
    setQ("");
    setType("");
    setTag("");
    setPlace("");
    setYear("");
    setSort("newest");
  }

  const folderOptions = flattenFolders(folders);

  return (
    <div
      className="relative"
      onDragEnter={(event) => {
        event.preventDefault();
        if (!canUpload) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (canUpload) uploadFiles(Array.from(event.dataTransfer.files), fixed?.folderId ?? null);
      }}
    >
      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-40 m-3 flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent-soft)_88%,white)]">
          <div className="text-center">
            <Upload className="mx-auto h-8 w-8 text-[var(--accent)]" />
            <p className="mt-2 font-display text-[22px] font-semibold text-[var(--accent)]">
              Glissez vos fichiers ici
            </p>
            <p className="text-[12px] text-[var(--ink-muted)]">Photos et vidéos, jusqu'à 2 Go par fichier.</p>
          </div>
        </div>
      ) : null}

      {selected.size > 0 ? (
        <div className="sticky top-14 z-10 border-b border-[var(--border)] bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1.5 text-[12.5px] font-medium">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[10px] text-white">
                {selected.size}
              </span>
              sélectionné{selected.size > 1 ? "s" : ""}
            </span>
            <Button size="sm" variant="secondary" onClick={downloadSelection}>
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Télécharger
            </Button>
            {fixed?.trash ? (
              <Button size="sm" variant="secondary" onClick={restoreSelection}>
                Restaurer
              </Button>
            ) : (
              <>
                {canEdit ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => setMoveOpen(true)}>
                      <FolderInput className="h-3.5 w-3.5" />
                      Déplacer
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setTagOpen(true)}>
                      <Tag className="h-3.5 w-3.5" />
                      Tags
                    </Button>
                  </>
                ) : null}
                {canShare ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => openShare(selectedAssets)}
                    className="ml-auto"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Partager la sélection
                  </Button>
                ) : null}
              </>
            )}
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Tout désélectionner
            </Button>
            {canEdit ? (
              <Button size="sm" variant="ghost" onClick={deleteSelection} className="text-[var(--danger)]">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="px-4 pb-16 pt-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Bibliothèque
            </p>
            <h1 className="font-display text-[28px] font-semibold leading-tight text-[var(--ink)]">
              {title}
            </h1>
            {description ? (
              <p className="mt-1 max-w-2xl text-[12.5px] text-[var(--ink-muted)]">{description}</p>
            ) : null}
          </div>
          <p className="text-[12px] text-[var(--ink-muted)]">
            {total.toLocaleString("fr-FR")} média{total > 1 ? "s" : ""}
          </p>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Select
            value={type}
            onChange={(event) => setType(event.target.value)}
            className="h-8 w-auto min-w-[108px] text-[11.5px]"
            aria-label="Type"
          >
            <option value="">Type</option>
            <option value="image">Photos</option>
            <option value="video">Vidéos</option>
          </Select>
          <Select
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            className="h-8 w-auto min-w-[120px] text-[11.5px]"
            aria-label="Lieu"
          >
            <option value="">Lieu</option>
            {places.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select
            value={year}
            onChange={(event) => setYear(event.target.value)}
            className="h-8 w-auto min-w-[96px] text-[11.5px]"
            aria-label="Année"
          >
            <option value="">Année</option>
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select
            value={tag}
            onChange={(event) => setTag(event.target.value)}
            className="h-8 w-auto min-w-[112px] text-[11.5px]"
            aria-label="Tag"
          >
            <option value="">Tags</option>
            {tags.map((value) => (
              <option key={value.id} value={value.slug}>
                {value.name}
              </option>
            ))}
          </Select>
          <Select
            value={sort}
            onChange={(event) => setSort(event.target.value as AssetQuery["sort"])}
            className="h-8 w-auto min-w-[132px] text-[11.5px]"
            aria-label="Trier"
          >
            <option value="newest">Plus récents</option>
            <option value="oldest">Plus anciens</option>
            <option value="captured">Date de prise de vue</option>
            <option value="name">Nom</option>
            <option value="size">Taille</option>
          </Select>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="h-8 rounded-lg px-2 text-[11.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              Effacer les filtres
            </button>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            {q ? (
              <span className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-white px-2 py-1 text-[10.5px] text-[var(--ink-muted)]">
                <Search className="h-3 w-3" />
                {q}
                <button type="button" onClick={() => setQ("")} aria-label="Effacer la recherche">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ) : null}
            <div className="flex rounded-lg border border-[var(--border)] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setView("grid")}
                className={cn(
                  "rounded-md p-1.5",
                  view === "grid" ? "bg-[var(--surface-sunken)] text-[var(--ink)]" : "text-[var(--ink-subtle)]",
                )}
                aria-label="Grille"
              >
                <Grid2X2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                className={cn(
                  "rounded-md p-1.5",
                  view === "list" ? "bg-[var(--surface-sunken)] text-[var(--ink)]" : "text-[var(--ink-subtle)]",
                )}
                aria-label="Liste"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {loading && assets.length === 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index}>
                <div className="skeleton aspect-[4/3] rounded-[10px]" />
                <div className="skeleton mt-2 h-3 w-3/4 rounded" />
                <div className="skeleton mt-1.5 h-2.5 w-1/2 rounded" />
              </div>
            ))}
          </div>
        ) : assets.length === 0 && !hasFilters ? (
          <div
            className="flex min-h-[440px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--border-strong)] bg-white/55 px-6 text-center"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              uploadFiles(Array.from(event.dataTransfer.files), fixed?.folderId ?? null);
            }}
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <ImagePlus className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-[24px] font-semibold">
              {fixed?.trash ? "La corbeille est vide." : "Votre photothèque est vide."}
            </h2>
            {!fixed?.trash ? (
              canUpload ? (
                <>
                  <p className="mt-1 max-w-md text-[13px] leading-relaxed text-[var(--ink-muted)]">
                    Glissez vos fichiers ici ou parcourez votre ordinateur. Photos et vidéos,
                    jusqu'à 2 Go par fichier.
                  </p>
                  <div className="mt-5 flex gap-2">
                    <Button variant="primary" onClick={() => openPicker(fixed?.folderId ?? null)}>
                      <Upload className="h-4 w-4" />
                      Importer des médias
                    </Button>
                    <Button variant="secondary" onClick={() => openPicker(fixed?.folderId ?? null)}>
                      Parcourir les fichiers
                    </Button>
                  </div>
                </>
              ) : (
                <p className="mt-1 max-w-md text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  Aucun média n'a encore été importé dans cet espace.
                </p>
              )
            ) : null}
          </div>
        ) : assets.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-white/50 text-center">
            <Search className="h-6 w-6 text-[var(--ink-subtle)]" />
            <h2 className="mt-3 font-display text-[22px] font-semibold">Aucun média ne correspond.</h2>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              Essayez un autre mot-clé ou effacez les filtres.
            </p>
            <Button variant="secondary" className="mt-4" onClick={clearFilters}>
              Effacer les filtres
            </Button>
          </div>
        ) : view === "grid" ? (
          <div className="space-y-6">
            {grouped.map((group) => (
              <section key={group.key}>
                {group.label ? (
                  <div className="sticky top-14 z-[5] -mx-1 mb-2 bg-[var(--surface-sunken)]/95 px-1 py-2 backdrop-blur">
                    <h2 className="text-[12px] font-semibold capitalize text-[var(--ink-muted)]">
                      {group.label}
                    </h2>
                  </div>
                ) : null}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {group.items.map((asset) => (
                    <MediaCard
                      key={asset.id}
                      asset={asset}
                      workspaceId={me.workspace.id}
                      selected={selected.has(asset.id)}
                      selectionMode={selected.size > 0}
                      onSelect={() => toggleSelect(asset.id)}
                      onOpen={() => setActiveId(asset.id)}
                      onFavorite={() => void favorite(asset.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-white">
            <div className="grid grid-cols-[36px_56px_1fr_140px_110px_90px] items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-[var(--ink-subtle)] max-lg:grid-cols-[32px_52px_1fr_100px]">
              <span />
              <span />
              <span>Nom</span>
              <span className="max-lg:hidden">Lieu</span>
              <span>Date</span>
              <span className="max-lg:hidden">Taille</span>
            </div>
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="grid grid-cols-[36px_56px_1fr_140px_110px_90px] items-center gap-2 border-b border-[var(--border)] px-3 py-2 last:border-0 hover:bg-[var(--surface-sunken)] max-lg:grid-cols-[32px_52px_1fr_100px]"
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(asset.id)}
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded border",
                    selected.has(asset.id)
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-strong)] bg-white text-transparent",
                  )}
                  aria-label="Sélectionner"
                >
                  <Check className="h-3 w-3" />
                </button>
                <button type="button" onClick={() => setActiveId(asset.id)} className="h-10 w-14 overflow-hidden rounded-md bg-[var(--surface-sunken)]">
                  {asset.variants.thumb ? (
                    <img
                      src={`/api/v1/workspaces/${me.workspace.id}/assets/${asset.id}/file?variant=thumb`}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : null}
                </button>
                <button type="button" onClick={() => setActiveId(asset.id)} className="min-w-0 text-left">
                  <span className="block truncate text-[12.5px] font-medium">{asset.title}</span>
                  <span className="block truncate text-[10.5px] text-[var(--ink-muted)]">
                    {asset.kind === "video" ? "Vidéo" : "Photo"}
                  </span>
                </button>
                <span className="truncate text-[11.5px] text-[var(--ink-muted)] max-lg:hidden">
                  {asset.locationName ?? "—"}
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)]">
                  {new Date(asset.capturedAt ?? asset.createdAt).toLocaleDateString("fr-FR")}
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)] max-lg:hidden">
                  {(asset.sizeBytes / 1024 / 1024).toFixed(1)} Mo
                </span>
              </div>
            ))}
          </div>
        )}

        <div ref={sentinel} className="flex justify-center py-8">
          {loadingMore ? (
            <span className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
            </span>
          ) : cursor ? (
            <Button variant="secondary" size="sm" onClick={loadMore}>
              Charger plus
            </Button>
          ) : assets.length > 0 ? (
            <span className="text-[11px] text-[var(--ink-subtle)]">Tous les médias sont affichés.</span>
          ) : null}
        </div>
      </div>

      {activeAsset ? (
        <AssetDetail
          asset={activeAsset}
          me={me}
          onClose={() => setActiveId(null)}
          onChanged={(updated) => {
            if (updated) {
              setAssets((current) =>
                current.map((asset) => (asset.id === updated.id ? updated : asset)),
              );
            } else {
              void loadFirst(false);
            }
          }}
          onShare={(asset) => openShare([asset])}
          trashMode={fixed?.trash}
          onPrev={() => {
            const index = assets.findIndex((asset) => asset.id === activeAsset.id);
            if (index > 0) setActiveId(assets[index - 1]!.id);
          }}
          onNext={() => {
            const index = assets.findIndex((asset) => asset.id === activeAsset.id);
            if (index >= 0 && index < assets.length - 1) setActiveId(assets[index + 1]!.id);
          }}
        />
      ) : null}

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        me={me}
        assets={shareAssets}
        onCreated={() => {
          showToast("Partage créé.");
          router.refresh();
        }}
      />

      <Modal open={moveOpen} onClose={() => setMoveOpen(false)} title="Déplacer les médias">
        <div className="space-y-4 p-5">
          <Select value={moveFolder} onChange={(event) => setMoveFolder(event.target.value)}>
            <option value="">Choisir un dossier…</option>
            {folderOptions.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {"— ".repeat(folder.depth)}
                {folder.name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMoveOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" onClick={applyMove} disabled={!moveFolder}>
              Déplacer
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={tagOpen} onClose={() => setTagOpen(false)} title="Ajouter des tags">
        <div className="space-y-4 p-5">
          <p className="text-[12px] text-[var(--ink-muted)]">
            Séparez les tags par des virgules. Ils seront ajoutés à tous les médias sélectionnés.
          </p>
          <Input
            value={bulkTags}
            onChange={(event) => setBulkTags(event.target.value)}
            placeholder="randonnée, forêt, nature"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTagOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" onClick={applyTags} disabled={!bulkTags.trim()}>
              Ajouter les tags
            </Button>
          </div>
        </div>
      </Modal>

      {toast ? (
        <div
          className={cn(
            "fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-[12px] font-medium text-white shadow-lg lg:bottom-6",
            toast.tone === "error" ? "bg-[var(--danger)]" : "bg-[var(--ink)]",
          )}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
