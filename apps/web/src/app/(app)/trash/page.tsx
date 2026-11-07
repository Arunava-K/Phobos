import { currentMe } from "@/lib/api";
import { loadLibraryData, queryFromSearchParams } from "@/lib/library-data";
import { LibraryView } from "@/components/library-view";

export const dynamic = "force-dynamic";

export default async function TrashPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await currentMe();
  const query = queryFromSearchParams(await searchParams);
  const data = await loadLibraryData({ me, query, trash: true });
  return (
    <LibraryView
      key={JSON.stringify(query)}
      me={me}
      title="Corbeille"
      description="Les médias supprimés sont conservés 30 jours avant leur suppression définitive."
      fixed={{ trash: true }}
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
