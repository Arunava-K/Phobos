import { notFound, redirect } from "next/navigation";
import { ApiError } from "@phobos/api-client";
import { currentMe, serverApi } from "@/lib/api";
import { SharePageView } from "@/components/share-page-view";

export const dynamic = "force-dynamic";

export default async function SharePage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  let me;
  try {
    me = await currentMe();
  } catch {
    redirect(`/login?next=/s/${publicId}`);
  }
  try {
    const api = await serverApi();
    const response = await api.sharePage(me.workspace.id, publicId);
    return (
      <SharePageView
        workspaceId={me.workspace.id}
        workspaceName={me.workspace.name}
        workspaceLogo={me.workspace.logo}
        share={response.share}
        assets={response.assets}
        available={response.available}
        reason={response.reason}
      />
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
