import { getSession } from "@phobos/auth";
import { getMembershipRole, forbidden, unauthorized, type Ctx } from "@phobos/services";
import type { Context } from "hono";

export async function requireUser(c: Context) {
  const session = await getSession(c.req.raw.headers);
  if (!session) throw unauthorized();
  return session;
}

export async function requireCtx(c: Context, workspaceId: string): Promise<Ctx> {
  const session = await requireUser(c);
  const role = await getMembershipRole(session.user.id, workspaceId);
  if (!role) throw forbidden("You are not a member of this workspace");
  return {
    workspaceId,
    userId: session.user.id,
    role,
  };
}
