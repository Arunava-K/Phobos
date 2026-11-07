import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { loadSharedEnv } from "@phobos/config";
import { schema } from "./schema";

const env = loadSharedEnv();

const client = postgres(env.DATABASE_URL, {
  max: env.NODE_ENV === "production" ? 20 : 10,
  onnotice: () => undefined,
});

export const db = drizzle(client, { schema });
export const sqlClient = client;
export { schema };
export * from "./schema";
