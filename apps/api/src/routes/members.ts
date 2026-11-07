import { Hono } from "hono";
import { inviteMemberSchema, updateMemberSchema } from "@phobos/core";
import {
  inviteMember,
  listInvitations,
  listMembers,
  removeMember,
  updateMemberRole,
} from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";

export const memberRoutes = new Hono();

memberRoutes.get("/workspaces/:ws/members", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listMembers(ctx) });
});

memberRoutes.get("/workspaces/:ws/invitations", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listInvitations(ctx) });
});

memberRoutes.post("/workspaces/:ws/invitations", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, inviteMemberSchema);
  return c.json(await inviteMember(ctx, input), 201);
});

memberRoutes.patch("/workspaces/:ws/members/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, updateMemberSchema);
  return c.json(await updateMemberRole(ctx, c.req.param("id"), input.role));
});

memberRoutes.delete("/workspaces/:ws/members/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await removeMember(ctx, c.req.param("id")));
});
