import { Hono } from "hono";
import { createFolderSchema, createTagSchema, updateFolderSchema } from "@phobos/core";
import {
  createFolder,
  createTag,
  deleteFolder,
  getStorageStats,
  listActivity,
  listFolders,
  listTags,
  requireCapability,
  updateFolder,
} from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";

export const libraryRoutes = new Hono();

libraryRoutes.get("/workspaces/:ws/folders", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listFolders(ctx) });
});

libraryRoutes.post("/workspaces/:ws/folders", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, createFolderSchema);
  return c.json(await createFolder(ctx, input), 201);
});

libraryRoutes.patch("/workspaces/:ws/folders/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, updateFolderSchema);
  return c.json(await updateFolder(ctx, c.req.param("id"), input));
});

libraryRoutes.delete("/workspaces/:ws/folders/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  await deleteFolder(ctx, c.req.param("id"));
  return c.json({ ok: true });
});

libraryRoutes.get("/workspaces/:ws/tags", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listTags(ctx) });
});

libraryRoutes.post("/workspaces/:ws/tags", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, createTagSchema);
  return c.json(await createTag(ctx, input), 201);
});

libraryRoutes.get("/workspaces/:ws/storage", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await getStorageStats(ctx));
});

libraryRoutes.get("/workspaces/:ws/activity", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  requireCapability(ctx, "audit:read");
  return c.json({ items: await listActivity(ctx) });
});
