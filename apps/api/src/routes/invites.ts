import { Hono } from "hono";
import { acceptInvite, getInviteInfo, getMe } from "@phobos/services";
import { requireUser } from "../lib/context";

export const inviteRoutes = new Hono();

inviteRoutes.get("/invites/:token", async (c) => {
  return c.json(await getInviteInfo(c.req.param("token")));
});

inviteRoutes.post("/invites/:token/accept", async (c) => {
  const session = await requireUser(c);
  await acceptInvite(session.user.id, session.user.email, c.req.param("token"));
  return c.json(await getMe(session.user.id));
});
