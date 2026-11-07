export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Phobos API",
    version: "0.1.0",
    description:
      "Shared media library API. Web uses cookie sessions; mobile uses Better Auth bearer tokens.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "phobos.session_token" },
      bearerAuth: { type: "http", scheme: "bearer" },
    },
  },
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  paths: {
    "/v1/me": { get: { summary: "Current user, workspace and capabilities" } },
    "/v1/workspaces/{workspaceId}/assets": {
      get: { summary: "List and search assets" },
    },
    "/v1/workspaces/{workspaceId}/assets/{assetId}": {
      get: { summary: "Get an asset" },
      patch: { summary: "Update metadata and tags" },
      delete: { summary: "Move an asset to trash" },
    },
    "/v1/workspaces/{workspaceId}/uploads": {
      post: { summary: "Upload a media file through the API (local storage)" },
    },
    "/v1/workspaces/{workspaceId}/uploads/presign": {
      post: { summary: "Prepare a direct-to-S3 upload" },
    },
    "/v1/workspaces/{workspaceId}/uploads/{assetId}/complete": {
      post: { summary: "Finalize a direct-to-S3 upload" },
    },
    "/v1/workspaces/{workspaceId}/folders": {
      get: { summary: "Folder tree" },
      post: { summary: "Create a folder" },
    },
    "/v1/workspaces/{workspaceId}/tags": {
      get: { summary: "List tags with counts" },
      post: { summary: "Create a tag" },
    },
    "/v1/workspaces/{workspaceId}/shares": {
      get: { summary: "List active shares" },
      post: { summary: "Create a curated share" },
    },
    "/v1/workspaces/{workspaceId}/shares/{publicId}": {
      get: { summary: "Get a share page for a signed-in member" },
    },
    "/v1/workspaces/{workspaceId}/shares/{publicId}/zip": {
      get: { summary: "Download every asset in a share as a zip" },
    },
    "/v1/workspaces/{workspaceId}/ai/settings": {
      get: { summary: "AI settings and taxonomy" },
      patch: { summary: "Update AI settings" },
    },
    "/v1/workspaces/{workspaceId}/ai/suggestions": {
      get: { summary: "Pending tag suggestions" },
    },
    "/v1/workspaces/{workspaceId}/ai/assets/{assetId}/suggestions": {
      get: { summary: "Suggestions for one asset" },
    },
    "/v1/workspaces/{workspaceId}/ai/backfill": {
      post: { summary: "Queue AI analysis for existing media" },
    },
    "/admin/queues": {
      get: { summary: "Queue health and job counts (workspace admins)" },
    },
    "/v1/workspaces/{workspaceId}/members": {
      get: { summary: "Workspace members" },
    },
    "/v1/workspaces/{workspaceId}/invitations": {
      get: { summary: "Pending invitations" },
      post: { summary: "Invite a member" },
    },
  },
} as const;
