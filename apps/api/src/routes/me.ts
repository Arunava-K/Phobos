import { Hono } from "hono";
import { getMe } from "@phobos/services";
import { requireUser } from "../lib/context";

export const meRoutes = new Hono();

meRoutes.get("/me", async (c) => {
  const session = await requireUser(c);
  return c.json(await getMe(session.user.id));
});
