import type { Context } from "hono";
import { z } from "zod";
import { AppError } from "@phobos/services";

export async function parseJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body = await c.req.json().catch(() => {
    throw new AppError(400, "bad_request", "Invalid JSON body");
  });
  return schema.parse(body);
}

export function errorResponse(c: Context, error: unknown) {
  if (error instanceof AppError) {
    return c.json({ error: error.message, code: error.code }, error.status as 400);
  }
  if (error instanceof z.ZodError) {
    return c.json(
      { error: "Invalid request", code: "validation_error", issues: error.issues },
      400,
    );
  }
  console.error(error);
  return c.json({ error: "Internal server error", code: "internal_error" }, 500);
}
