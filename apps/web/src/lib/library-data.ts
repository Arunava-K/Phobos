import type { AssetQuery, FolderDto, MeResponse } from "@phobos/core";
import { serverApi } from "./api";

export async function loadLibraryData({
  me,
  query,
  folderId,
  favorite,
  trash,
}: {
  me: MeResponse;
  query: Partial<AssetQuery>;
  folderId?: string;
  favorite?: boolean;
  trash?: boolean;
}) {
  const api = await serverApi();
  const params: Partial<AssetQuery> = {
    ...query,
    ...(folderId ? { folderId } : {}),
    ...(favorite ? { favorite: "true" } : {}),
    ...(trash ? { trash: "true" } : {}),
    limit: 48,
  };
  const [assets, tagsResponse, filters, foldersResponse] = await Promise.all([
    api.listAssets(me.workspace.id, params),
    api.tags(me.workspace.id),
    api.filters(me.workspace.id),
    api.folders(me.workspace.id),
  ]);
  return {
    initialAssets: assets.items,
    initialTotal: assets.total,
    initialCursor: assets.nextCursor,
    initialQuery: query,
    tags: tagsResponse.items,
    places: filters.places,
    years: filters.years,
    folders: foldersResponse.items as FolderDto[],
  };
}

export function queryFromSearchParams(params: Record<string, string | string[] | undefined>): Partial<AssetQuery> {
  const value = (key: string) => {
    const entry = params[key];
    return Array.isArray(entry) ? entry[0] : entry;
  };
  const type = value("type");
  return {
    ...(value("q") ? { q: value("q") } : {}),
    ...(type === "image" || type === "video" ? { type } : {}),
    ...(value("tag") ? { tag: value("tag") } : {}),
    ...(value("place") ? { place: value("place") } : {}),
    ...(value("year") ? { year: Number(value("year")) } : {}),
    ...(value("sort") ? { sort: value("sort") as AssetQuery["sort"] } : {}),
  };
}
