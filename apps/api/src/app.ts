import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { sql } from "drizzle-orm";
import { auth, getSession } from "@phobos/auth";
import { loadApiEnv } from "@phobos/config";
import { db } from "@phobos/db";
import { getMe } from "@phobos/services";
import { getQueue, QUEUE } from "@phobos/jobs";
import { errorResponse } from "./lib/http";
import { openApiSpec } from "./openapi";
import { meRoutes } from "./routes/me";
import { assetRoutes } from "./routes/assets";
import { uploadRoutes } from "./routes/uploads";
import { libraryRoutes } from "./routes/library";
import { shareRoutes } from "./routes/shares";
import { aiRoutes } from "./routes/ai";
import { memberRoutes } from "./routes/members";
import { workspaceRoutes } from "./routes/workspace";
import { inviteRoutes } from "./routes/invites";

const env = loadApiEnv();

export const app = new Hono();

app.use(logger());
app.use(
  "*",
  cors({
    origin: (origin) => {
      const allowed = env.CORS_ORIGINS.split(",").map((value) => value.trim());
      if (!origin) return env.APP_URL;
      return allowed.includes(origin) ? origin : allowed[0] ?? "";
    },
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization", "X-Workspace-Id"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.get("/api/health", async (c) => {
  try {
    await db.execute(sql`select 1`);
    return c.json({ ok: true, database: "up", storage: env.STORAGE_DRIVER });
  } catch (error) {
    return c.json(
      { ok: false, database: "down", error: error instanceof Error ? error.message : "unknown" },
      503,
    );
  }
});

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.get("/api/admin/queues", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Unauthorized", code: "unauthorized" }, 401);
  const me = await getMe(session.user.id).catch(() => null);
  if (!me?.capabilities.includes("workspace:manage")) {
    return c.json({ error: "Forbidden", code: "forbidden" }, 403);
  }
  const queues = await Promise.all(
    Object.values(QUEUE).map(async (name) => {
      const queue = getQueue(name);
      return { name, ...(await queue.getJobCounts()) };
    }),
  );
  return c.json({ queues });
});

app.route("/api/v1", meRoutes);
app.route("/api/v1", inviteRoutes);
app.route("/api/v1", assetRoutes);
app.route("/api/v1", uploadRoutes);
app.route("/api/v1", libraryRoutes);
app.route("/api/v1", shareRoutes);
app.route("/api/v1", aiRoutes);
app.route("/api/v1", memberRoutes);
app.route("/api/v1", workspaceRoutes);

app.get("/api/openapi.json", (c) => c.json(openApiSpec));
app.get("/api/docs", (c) =>
  c.html(`<!doctype html>
<html>
  <head>
    <title>Phobos API</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>body{margin:0;background:#f6f5f2}</style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui'});</script>
  </body>
</html>`),
);

app.notFound((c) => c.json({ error: "Not found", code: "not_found" }, 404));
app.onError((error, c) => errorResponse(c, error));
