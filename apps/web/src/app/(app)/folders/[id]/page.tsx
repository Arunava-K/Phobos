import { notFound } from "next/navigation";
import type { FolderDto } from "@phobos/core";
import { currentMe, serverApi } from "@/lib/api";
import { loadLibraryData, queryFromSearchParams } from "@/lib/library-data";
import { LibraryView } from "@/components/library-view";

export const dynamic = "force-dynamic";

function findFolder(folders: FolderDto[], id: string): FolderDto | null {
  for (const folder of folders) {
    if (folder.id === id) return folder;
    const child = findFolder(folder.children, id);
    if (child) return child;
  }
  return null;
}

export default async function FolderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const me = await currentMe();
  const api = await serverApi();
  const folders = (await api.folders(me.workspace.id)).items;
  const folder = findFolder(folders, id);
  if (!folder) notFound();
  const query = queryFromSearchParams(await searchParams);
  const data = await loadLibraryData({ me, query, folderId: id });
  return (
    <LibraryView
      key={JSON.stringify(query)}
      me={me}
      title={folder.name}
      description={`${folder.assetCount} média${folder.assetCount > 1 ? "s" : ""} dans ce dossier.`}
      fixed={{ folderId: id }}
      initialAssets={data.initialAssets}
      initialTotal={data.initialTotal}
      initialCursor={data.initialCursor}
      initialQuery={query}
      tags={data.tags}
      places={data.places}
      years={data.years}
      folders={data.folders}
    />
  );
}
