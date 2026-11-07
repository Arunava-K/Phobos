import type { AssetQuery } from "@phobos/core";
import { currentMe } from "@/lib/api";
import { loadLibraryData, queryFromSearchParams } from "@/lib/library-data";
import { LibraryView } from "@/components/library-view";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await currentMe();
  const params = await searchParams;
  const query = queryFromSearchParams(params);
  const data = await loadLibraryData({ me, query });
  return (
    <LibraryView
      key={JSON.stringify(query)}
      me={me}
      title="Tous les médias"
      description="La photothèque partagée de votre équipe."
      groupByDate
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
