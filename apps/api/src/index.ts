import { serve } from "@hono/node-server";
import { loadApiEnv } from "@phobos/config";
import { app } from "./app";

const env = loadApiEnv();

serve(
  {
    fetch: app.fetch,
    port: env.PORT,
  },
  (info) => {
    console.log(`Phobos API listening on http://localhost:${info.port}`);
  },
);
