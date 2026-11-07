import type {
  AssetDto,
  AssetQuery,
  FolderDto,
  MeResponse,
  ShareDto,
  TagDto,
} from "@phobos/core";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  headers?: Record<string, string>;
}

export interface SharePageResponse {
  share: ShareDto;
  available: boolean;
  reason: "expired" | "revoked" | null;
  assets: AssetDto[];
}

export interface SuggestionDto {
  id: string;
  assetId: string;
  labelKey: string;
  label: string;
  confidence: number;
  source: string;
  model: string;
  status: string;
  createdAt: string;
  assetTitle: string;
  assetKind: string;
  assetThumbhash: string | null;
  category: string | null;
}

export interface AiSettings {
  enabled: boolean;
  provider: string;
  minConfidence: number;
  autoApplyThreshold: number | null;
  locale: string;
  taxonomy: Array<{
    id: string;
    key: string;
    labelFr: string;
    labelEn: string;
    promptEn: string;
    category: string;
    threshold: number;
    active: boolean;
  }>;
}

function queryString(params: Record<string, unknown>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const value = search.toString();
  return value ? `?${value}` : "";
}

export function createApiClient({ baseUrl, headers = {} }: ApiClientOptions) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const isForm = init.body instanceof FormData;
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...headers,
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };
      throw new ApiError(
        response.status,
        body.code ?? "request_failed",
        body.error ?? "Request failed",
      );
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  return {
    me: () => request<MeResponse>("/api/v1/me"),
    listAssets: (ws: string, params: Partial<AssetQuery> = {}) =>
      request<{ items: AssetDto[]; total: number; nextCursor: string | null }>(
        `/api/v1/workspaces/${ws}/assets${queryString(params)}`,
      ),
    getAsset: (ws: string, id: string) =>
      request<AssetDto>(`/api/v1/workspaces/${ws}/assets/${id}`),
    updateAsset: (ws: string, id: string, input: Record<string, unknown>) =>
      request<AssetDto>(`/api/v1/workspaces/${ws}/assets/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    deleteAsset: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/assets/${id}`, {
        method: "DELETE",
      }),
    restoreAsset: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/assets/${id}/restore`, {
        method: "POST",
      }),
    toggleFavorite: (ws: string, id: string) =>
      request<{ favorite: boolean }>(
        `/api/v1/workspaces/${ws}/assets/${id}/favorite`,
        { method: "POST" },
      ),
    bulkTag: (ws: string, assetIds: string[], tags: string[]) =>
      request<{ count: number; tags: string[] }>(
        `/api/v1/workspaces/${ws}/assets/tags`,
        { method: "POST", body: JSON.stringify({ assetIds, tags }) },
      ),
    filters: (ws: string) =>
      request<{ places: string[]; years: number[] }>(
        `/api/v1/workspaces/${ws}/assets/filters`,
      ),
    folders: (ws: string) =>
      request<{ items: FolderDto[] }>(`/api/v1/workspaces/${ws}/folders`),
    createFolder: (ws: string, input: { name: string; parentId?: string | null }) =>
      request<FolderDto>(`/api/v1/workspaces/${ws}/folders`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateFolder: (ws: string, id: string, input: Record<string, unknown>) =>
      request<FolderDto>(`/api/v1/workspaces/${ws}/folders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    deleteFolder: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/folders/${id}`, {
        method: "DELETE",
      }),
    tags: (ws: string) =>
      request<{ items: TagDto[] }>(`/api/v1/workspaces/${ws}/tags`),
    createTag: (ws: string, input: { name: string; color?: string }) =>
      request<TagDto>(`/api/v1/workspaces/${ws}/tags`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    upload: (ws: string, file: File, folderId?: string | null) => {
      const form = new FormData();
      form.set("file", file);
      if (folderId) form.set("folderId", folderId);
      return request<{ id: string; duplicateOf: string | null; asset: AssetDto }>(
        `/api/v1/workspaces/${ws}/uploads`,
        { method: "POST", body: form },
      );
    },
    shares: (ws: string) =>
      request<{ items: ShareDto[] }>(`/api/v1/workspaces/${ws}/shares`),
    createShare: (
      ws: string,
      input: {
        title: string;
        description?: string | null;
        assetIds: string[];
        coverAssetId?: string | null;
        expiresAt?: string | null;
        allowDownload: boolean;
      },
    ) =>
      request<ShareDto>(`/api/v1/workspaces/${ws}/shares`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    revokeShare: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/shares/${id}/revoke`, {
        method: "POST",
      }),
    sharePage: (ws: string, publicId: string) =>
      request<SharePageResponse>(
        `/api/v1/workspaces/${ws}/shares/${publicId}`,
      ),
    assetSuggestions: (ws: string, assetId: string) =>
      request<{ items: SuggestionDto[] }>(
        `/api/v1/workspaces/${ws}/ai/assets/${assetId}/suggestions`,
      ),
    suggestions: (ws: string) =>
      request<{ items: SuggestionDto[]; pending: number; stats: Record<string, number> }>(
        `/api/v1/workspaces/${ws}/ai/suggestions`,
      ),
    acceptSuggestion: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/ai/suggestions/${id}/accept`, {
        method: "POST",
      }),
    rejectSuggestion: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/ai/suggestions/${id}/reject`, {
        method: "POST",
      }),
    bulkSuggestions: (ws: string, ids: string[], decision: "accept" | "reject") =>
      request<{ ok: true; count: number }>(
        `/api/v1/workspaces/${ws}/ai/suggestions/bulk`,
        { method: "POST", body: JSON.stringify({ suggestionIds: ids, decision }) },
      ),
    aiSettings: (ws: string) =>
      request<AiSettings>(`/api/v1/workspaces/${ws}/ai/settings`),
    updateAiSettings: (ws: string, input: Record<string, unknown>) =>
      request<AiSettings>(`/api/v1/workspaces/${ws}/ai/settings`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    updateTaxonomy: (ws: string, input: Record<string, unknown>) =>
      request(`/api/v1/workspaces/${ws}/ai/taxonomy`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    backfillAi: (ws: string) =>
      request<{ queued: number }>(`/api/v1/workspaces/${ws}/ai/backfill`, {
        method: "POST",
      }),
    members: (ws: string) =>
      request<{ items: Array<Record<string, unknown>> }>(
        `/api/v1/workspaces/${ws}/members`,
      ),
    invitations: (ws: string) =>
      request<{ items: Array<Record<string, unknown>> }>(
        `/api/v1/workspaces/${ws}/invitations`,
      ),
    invite: (ws: string, input: { email: string; role: string }) =>
      request<{ inviteUrl: string; email: string; role: string }>(
        `/api/v1/workspaces/${ws}/invitations`,
        { method: "POST", body: JSON.stringify(input) },
      ),
    updateMember: (ws: string, id: string, role: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/members/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    removeMember: (ws: string, id: string) =>
      request<{ ok: true }>(`/api/v1/workspaces/${ws}/members/${id}`, {
        method: "DELETE",
      }),
    activity: (ws: string) =>
      request<{ items: Array<Record<string, unknown>> }>(
        `/api/v1/workspaces/${ws}/activity`,
      ),
    storage: (ws: string) =>
      request<{
        assetCount: number;
        originalBytes: number;
        renditionBytes: number;
        usedBytes: number;
        quotaBytes: number;
      }>(`/api/v1/workspaces/${ws}/storage`),
    updateWorkspace: (ws: string, input: Record<string, unknown>) =>
      request(`/api/v1/workspaces/${ws}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    inviteInfo: (token: string) =>
      request<{
        email: string;
        role: string;
        workspaceName: string;
        workspaceAccent: string;
        workspaceLocale: string;
      }>(`/api/v1/invites/${token}`),
    acceptInvite: (token: string) =>
      request<MeResponse>(`/api/v1/invites/${token}/accept`, { method: "POST" }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
