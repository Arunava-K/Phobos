import { redirect } from "next/navigation";
import type { FolderDto } from "@phobos/core";
import { currentMe, serverApi } from "@/lib/api";
import { UploadProvider } from "@/components/upload-provider";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let me;
  try {
    me = await currentMe();
  } catch {
    redirect("/login");
  }

  const api = await serverApi();
  let folders: FolderDto[] = [];
  let pendingSuggestions = 0;
  try {
    const response = await api.folders(me.workspace.id);
    folders = response.items;
  } catch {
    // keep empty
  }
  try {
    const response = await api.suggestions(me.workspace.id);
    pendingSuggestions = response.pending;
  } catch {
    // keep zero
  }

  return (
    <UploadProvider workspaceId={me.workspace.id}>
      <AppShell me={me} folders={folders} pendingSuggestions={pendingSuggestions}>
        {children}
      </AppShell>
    </UploadProvider>
  );
}
