import { Hono } from "hono";
import { updateWorkspaceSchema } from "@phobos/core";
import { updateWorkspace } from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";

export const workspaceRoutes = new Hono();

workspaceRoutes.patch("/workspaces/:ws", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, updateWorkspaceSchema);
  return c.json(await updateWorkspace(ctx, input));
});
