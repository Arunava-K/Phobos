import { currentMe, serverApi } from "@/lib/api";
import { SuggestionsView } from "@/components/suggestions-view";

export const dynamic = "force-dynamic";

export default async function SuggestionsPage() {
  const me = await currentMe();
  const api = await serverApi();
  const [suggestions, settings] = await Promise.all([
    api.suggestions(me.workspace.id),
    api.aiSettings(me.workspace.id),
  ]);
  return (
    <SuggestionsView
      me={me}
      initialSuggestions={suggestions.items}
      aiEnabled={settings.enabled}
    />
  );
}
