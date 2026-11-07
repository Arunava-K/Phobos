import { can, type Capability, type Role } from "@phobos/core";
import { forbidden } from "./errors";

export interface Ctx {
  workspaceId: string;
  userId: string;
  role: Role;
}

export function requireCapability(ctx: Ctx, capability: Capability) {
  if (!can(ctx.role, capability)) throw forbidden();
}
