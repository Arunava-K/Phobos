import { createHash } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import {
  db,
  invitation,
  membership,
  user,
  workspace,
} from "@phobos/db";
import { assertRole, type Role } from "@phobos/core";
import { sendEmail, inviteEmail } from "@phobos/email";
import { loadSharedEnv } from "@phobos/config";
import { conflict, forbidden, notFound } from "./errors";
import { inviteToken, newId } from "./ids";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { logActivity } from "./activity";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function listMembers(ctx: Ctx) {
  requireCapability(ctx, "media:read");
  const rows = await db
    .select({
      id: membership.id,
      userId: membership.userId,
      role: membership.role,
      status: membership.status,
      createdAt: membership.createdAt,
      name: user.name,
      email: user.email,
      image: user.image,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.workspaceId, ctx.workspaceId))
    .orderBy(asc(membership.createdAt));
  return rows.map((row) => ({ ...row, role: assertRole(row.role) }));
}

export async function listInvitations(ctx: Ctx) {
  requireCapability(ctx, "members:manage");
  return db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      acceptedAt: invitation.acceptedAt,
      createdAt: invitation.createdAt,
    })
    .from(invitation)
    .where(eq(invitation.workspaceId, ctx.workspaceId))
    .orderBy(asc(invitation.createdAt));
}

export async function inviteMember(
  ctx: Ctx,
  input: { email: string; role: "admin" | "contributor" | "viewer" },
) {
  requireCapability(ctx, "members:manage");
  const email = input.email.toLowerCase();
  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existingUser) {
    const [existingMember] = await db
      .select({ id: membership.id })
      .from(membership)
      .where(
        and(
          eq(membership.workspaceId, ctx.workspaceId),
          eq(membership.userId, existingUser.id),
        ),
      )
      .limit(1);
    if (existingMember) throw conflict("This person is already a member");
  }

  const [ws] = await db
    .select({ name: workspace.name, locale: workspace.locale })
    .from(workspace)
    .where(eq(workspace.id, ctx.workspaceId))
    .limit(1);
  const [inviter] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, ctx.userId))
    .limit(1);
  if (!ws) throw notFound("Workspace not found");

  const token = inviteToken();
  const id = newId();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(invitation).values({
    id,
    workspaceId: ctx.workspaceId,
    email,
    role: input.role,
    tokenHash: hashToken(token),
    expiresAt,
    invitedBy: ctx.userId,
  });

  const env = loadSharedEnv();
  const inviteUrl = `${env.APP_URL}/invite/${token}`;
  const emailContent = inviteEmail({
    workspaceName: ws.name,
    inviterName: inviter?.name ?? "Un collègue",
    inviteUrl,
    role: input.role,
    locale: ws.locale === "en" ? "en" : "fr",
  });
  await sendEmail({ to: email, ...emailContent });
  await logActivity(ctx, "member.invited", "invitation", id, { email, role: input.role });
  return { id, inviteUrl, email, role: input.role, expiresAt };
}

export async function getInviteInfo(token: string) {
  const [row] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      acceptedAt: invitation.acceptedAt,
      workspaceName: workspace.name,
      workspaceLogo: workspace.logo,
      workspaceAccent: workspace.accent,
      workspaceLocale: workspace.locale,
    })
    .from(invitation)
    .innerJoin(workspace, eq(workspace.id, invitation.workspaceId))
    .where(eq(invitation.tokenHash, hashToken(token)))
    .limit(1);
  if (!row) throw notFound("Invitation not found");
  if (row.acceptedAt) throw conflict("Invitation already accepted");
  if (row.expiresAt.getTime() < Date.now()) throw conflict("Invitation expired");
  return row;
}

export async function acceptInvite(userId: string, userEmail: string, token: string) {
  const info = await getInviteInfo(token);
  if (info.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw forbidden("This invitation is for another email address");
  }
  const role: Role = assertRole(info.role);
  const [existing] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(
      and(
        eq(membership.workspaceId, (await getInviteWorkspaceId(token))!),
        eq(membership.userId, userId),
      ),
    )
    .limit(1);
  if (!existing) {
    const [row] = await db
      .select({ workspaceId: invitation.workspaceId })
      .from(invitation)
      .where(eq(invitation.id, info.id))
      .limit(1);
    await db.insert(membership).values({
      id: newId(),
      workspaceId: row!.workspaceId,
      userId,
      role,
      status: "active",
    });
  }
  await db
    .update(invitation)
    .set({ acceptedAt: new Date() })
    .where(eq(invitation.id, info.id));
  return info;
}

async function getInviteWorkspaceId(token: string) {
  const [row] = await db
    .select({ workspaceId: invitation.workspaceId })
    .from(invitation)
    .where(eq(invitation.tokenHash, hashToken(token)))
    .limit(1);
  return row?.workspaceId;
}

export async function updateMemberRole(
  ctx: Ctx,
  membershipId: string,
  role: "admin" | "contributor" | "viewer",
) {
  requireCapability(ctx, "members:manage");
  const [row] = await db
    .select()
    .from(membership)
    .where(
      and(eq(membership.id, membershipId), eq(membership.workspaceId, ctx.workspaceId)),
    )
    .limit(1);
  if (!row) throw notFound("Member not found");
  if (row.role === "owner") throw forbidden("The owner role cannot be changed");
  if (row.userId === ctx.userId) throw forbidden("You cannot change your own role");
  await db.update(membership).set({ role }).where(eq(membership.id, membershipId));
  await logActivity(ctx, "member.role_updated", "membership", membershipId, { role });
  return { ok: true };
}

export async function removeMember(ctx: Ctx, membershipId: string) {
  requireCapability(ctx, "members:manage");
  const [row] = await db
    .select()
    .from(membership)
    .where(
      and(eq(membership.id, membershipId), eq(membership.workspaceId, ctx.workspaceId)),
    )
    .limit(1);
  if (!row) throw notFound("Member not found");
  if (row.role === "owner") throw forbidden("The owner cannot be removed");
  if (row.userId === ctx.userId) throw forbidden("You cannot remove yourself");
  await db.delete(membership).where(eq(membership.id, membershipId));
  await logActivity(ctx, "member.removed", "membership", membershipId);
  return { ok: true };
}
