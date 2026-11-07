import { currentMe, serverApi } from "@/lib/api";
import { AiSettingsView } from "@/components/ai-settings-view";

export const dynamic = "force-dynamic";

export default async function TagsAiPage() {
  const me = await currentMe();
  const api = await serverApi();
  const settings = await api.aiSettings(me.workspace.id);
  return <AiSettingsView me={me} initialSettings={settings} />;
}
