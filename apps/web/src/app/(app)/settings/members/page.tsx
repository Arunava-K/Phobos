import { currentMe, serverApi } from "@/lib/api";
import { MembersSettings } from "@/components/members-settings";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const me = await currentMe();
  const api = await serverApi();
  const [members, invitations] = await Promise.all([
    api.members(me.workspace.id),
    api.invitations(me.workspace.id).catch(() => ({ items: [] })),
  ]);
  return (
    <MembersSettings
      me={me}
      initialMembers={members.items as never}
      initialInvitations={invitations.items as never}
    />
  );
}
