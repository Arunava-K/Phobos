import { Readable } from "node:stream";
import type { Context } from "hono";
import { getStorage } from "@phobos/storage";

export async function serveFile(
  c: Context,
  key: string,
  mimeType: string,
  filename: string,
  download = false,
) {
  const storage = getStorage();
  const signed = await storage.signedUrl(key);
  if (signed) return c.redirect(signed);
  const stream = await storage.getStream(key);
  const safeName = filename.replace(/["\r\n]/g, "");
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
