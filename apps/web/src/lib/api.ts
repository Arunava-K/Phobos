import { cookies } from "next/headers";
import { createApiClient } from "@phobos/api-client";

export async function serverApi() {
  const cookieStore = await cookies();
  return createApiClient({
    baseUrl: process.env.API_INTERNAL_URL ?? "http://localhost:3001",
    headers: { cookie: cookieStore.toString() },
  });
}

export async function currentMe() {
  const api = await serverApi();
  return api.me();
}
