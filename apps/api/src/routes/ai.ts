import { Hono } from "hono";
import {
  aiSettingsSchema,
  bulkSuggestionDecisionSchema,
  taxonomyLabelSchema,
} from "@phobos/core";
import {
  backfillAi,
  bulkDecideSuggestions,
  decideSuggestion,
  getAiSettings,
  listAssetSuggestions,
  listSuggestions,
  pendingSuggestionCount,
  reanalyzeAsset,
  reviewStats,
  updateAiSettings,
  upsertTaxonomyLabel,
} from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";

export const aiRoutes = new Hono();

aiRoutes.get("/workspaces/:ws/ai/settings", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await getAiSettings(ctx));
});

aiRoutes.patch("/workspaces/:ws/ai/settings", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, aiSettingsSchema);
  return c.json(await updateAiSettings(ctx, input));
});

aiRoutes.get("/workspaces/:ws/ai/suggestions", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const items = await listSuggestions(ctx);
  return c.json({
    items,
    pending: await pendingSuggestionCount(ctx),
    stats: await reviewStats(ctx),
  });
});

aiRoutes.get("/workspaces/:ws/ai/assets/:id/suggestions", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listAssetSuggestions(ctx, c.req.param("id")) });
});

aiRoutes.post("/workspaces/:ws/ai/suggestions/:id/accept", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await decideSuggestion(ctx, c.req.param("id"), "accept"));
});

aiRoutes.post("/workspaces/:ws/ai/suggestions/:id/reject", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await decideSuggestion(ctx, c.req.param("id"), "reject"));
});

aiRoutes.post("/workspaces/:ws/ai/suggestions/bulk", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, bulkSuggestionDecisionSchema);
  return c.json(await bulkDecideSuggestions(ctx, input.suggestionIds, input.decision));
});

aiRoutes.post("/workspaces/:ws/ai/taxonomy", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, taxonomyLabelSchema);
  return c.json(await upsertTaxonomyLabel(ctx, input), 201);
});

aiRoutes.post("/workspaces/:ws/ai/backfill", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await backfillAi(ctx));
});

aiRoutes.post("/workspaces/:ws/ai/assets/:id/reanalyze", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await reanalyzeAsset(ctx, c.req.param("id")));
});
