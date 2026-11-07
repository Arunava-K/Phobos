import { currentMe } from "@/lib/api";
import { loadLibraryData, queryFromSearchParams } from "@/lib/library-data";
import { LibraryView } from "@/components/library-view";

export const dynamic = "force-dynamic";

export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await currentMe();
  const query = queryFromSearchParams(await searchParams);
  const data = await loadLibraryData({ me, query, favorite: true });
  return (
    <LibraryView
      key={JSON.stringify(query)}
      me={me}
      title="Mes favoris"
      description="Les médias que vous avez marqués d'un cœur."
      fixed={{ favorite: true }}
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
