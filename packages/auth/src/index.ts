import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { loadSharedEnv } from "@phobos/config";
import { db, schema } from "@phobos/db";

const env = loadSharedEnv();

export const auth = betterAuth({
  appName: "Phobos",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.APP_URL, env.API_PUBLIC_URL],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    cookiePrefix: "phobos",
    useSecureCookies: env.NODE_ENV === "production",
  },
});

export async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

export type AuthSession = Awaited<ReturnType<typeof getSession>>;
