import { currentMe, serverApi } from "@/lib/api";
import { SharesView } from "@/components/shares-view";

export const dynamic = "force-dynamic";

export default async function SharesPage() {
  const me = await currentMe();
  const api = await serverApi();
  const response = await api.shares(me.workspace.id);
  return <SharesView me={me} initialShares={response.items} />;
}
