import { currentMe } from "@/lib/api";
import { WorkspaceSettings } from "@/components/workspace-settings";

export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage() {
  const me = await currentMe();
  return <WorkspaceSettings me={me} />;
}
