import { ZipArchive } from "archiver";
import { PassThrough, Readable } from "node:stream";

export interface ZipEntry {
  name: string;
  stream: Readable;
}

export function zipResponse(entries: ZipEntry[], filename: string) {
  const archive = new ZipArchive({ zlib: { level: 6 } });
  const output = new PassThrough();
  archive.pipe(output);
  for (const entry of entries) {
    archive.append(entry.stream, { name: entry.name });
  }
  archive.finalize().catch((error: Error) => output.destroy(error));
  return new Response(Readable.toWeb(output) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
