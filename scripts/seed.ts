import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { and, eq, sql } from "drizzle-orm";
import {
  db,
  asset,
  assetRendition,
  assetTag,
  folder,
  membership,
  share,
  shareItem,
  sqlClient,
  tag,
  user,
  workspace,
} from "@phobos/db";
import { auth } from "@phobos/auth";
import {
  DEFAULT_TAXONOMY,
  slugify,
} from "@phobos/core";
import { createSuggestionsForAsset, seedTaxonomy } from "@phobos/services";
import { getStorage, originalKey, renditionKey } from "@phobos/storage";
import {
  processImage,
  probeVideo,
  sha256,
  videoPoster,
  videoPreview,
} from "@phobos/media";
import { createTaggingProvider } from "@phobos/ai";
import { newId, publicId } from "@phobos/services";

interface SeedAsset {
  file: string;
  title: string;
  location: string;
  tags: string[];
  folder: string;
  capturedAt: string;
}

const manifest: SeedAsset[] = [
  { file: "forest-trail.jpg", title: "Sentier en forêt", location: "Forêt de Majimbini", tags: ["forêt", "randonnée", "nature"], folder: "Forêts & sentiers", capturedAt: "2026-06-14" },
  { file: "mountain-view.jpg", title: "Vue sur les montagnes", location: "Mont Choungui", tags: ["montagne", "randonnée", "nature"], folder: "Points de vue", capturedAt: "2026-06-08" },
  { file: "beach.jpg", title: "Plage de N'Gouja", location: "N'Gouja", tags: ["plage", "lagon", "nature"], folder: "Lagons & plages", capturedAt: "2026-06-21" },
  { file: "ocean.jpg", title: "Océan Indien", location: "Canal du Mozambique", tags: ["océan", "nature"], folder: "Lagons & plages", capturedAt: "2026-05-18" },
  { file: "waterfall.jpg", title: "Cascade en sous-bois", location: "Cascade de Soulou", tags: ["cascade", "forêt", "nature"], folder: "Cascades", capturedAt: "2026-05-09" },
  { file: "lagoon.jpg", title: "Lagon turquoise", location: "Lagon de Mayotte", tags: ["lagon", "plage", "nature"], folder: "Lagons & plages", capturedAt: "2026-05-27" },
  { file: "hiking.jpg", title: "Randonnée sur la crête", location: "Mont Bénara", tags: ["randonnée", "montagne", "nature"], folder: "Forêts & sentiers", capturedAt: "2026-06-02" },
  { file: "boat.jpg", title: "Pirogue sur le lagon", location: "Lagon de Mayotte", tags: ["bateau", "lagon"], folder: "Lagons & plages", capturedAt: "2026-05-11" },
  { file: "bird.jpg", title: "Oiseau marin", location: "Îlot Mtsamboro", tags: ["oiseau", "faune"], folder: "Faune & flore marine", capturedAt: "2026-04-16" },
  { file: "market.jpg", title: "Marché de Mamoudzou", location: "Mamoudzou", tags: ["marché", "culture"], folder: "Culture & patrimoine", capturedAt: "2026-04-23" },
  { file: "heritage.jpg", title: "Patrimoine colonial", location: "Dzaoudzi", tags: ["patrimoine", "architecture"], folder: "Culture & patrimoine", capturedAt: "2026-04-12" },
  { file: "food.jpg", title: "Cuisine locale", location: "Mamoudzou", tags: ["cuisine", "culture"], folder: "Culture & patrimoine", capturedAt: "2026-04-30" },
  { file: "lagoon-video.mp4", title: "Lagon en mouvement", location: "Lagon de Mayotte", tags: ["lagon", "vidéo", "nature"], folder: "Vidéos promotionnelles", capturedAt: "2026-03-19" },
];

const FOLDER_TREE: Array<{ name: string; children?: string[] }> = [
  {
    name: "Nature & randonnée",
    children: ["Forêts & sentiers", "Cascades", "Points de vue", "Mangroves"],
  },
  { name: "Lagons & plages" },
  { name: "Faune & flore marine" },
  { name: "Culture & patrimoine" },
  { name: "Événements" },
  { name: "Vidéos promotionnelles" },
];

async function ensureUser(email: string, password: string, name: string) {
  const [existing] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (existing) return existing;
  const result = await auth.api.signUpEmail({
    body: { email, password, name },
  });
  if (!result?.user) throw new Error(`Could not create user ${email}`);
  return result.user;
}

async function ensureWorkspace(ownerId: string) {
  const [existing] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.slug, "mayotte-tourisme"))
    .limit(1);
  if (existing) {
    const [member] = await db
      .select()
      .from(membership)
      .where(and(eq(membership.workspaceId, existing.id), eq(membership.userId, ownerId)))
      .limit(1);
    if (!member) {
      await db.insert(membership).values({
        id: newId(),
        workspaceId: existing.id,
        userId: ownerId,
        role: "owner",
      });
    }
    return existing;
  }
  const id = newId();
  const [created] = await db
    .insert(workspace)
    .values({
      id,
      name: "Mayotte Tourisme",
      slug: "mayotte-tourisme",
      accent: "#F4512C",
      locale: "fr",
      aiEnabled: true,
      aiProvider: process.env.AI_PROVIDER ?? "stub",
      aiMinConfidence: 0.3,
    })
    .returning();
  await db.insert(membership).values({
    id: newId(),
    workspaceId: id,
    userId: ownerId,
    role: "owner",
  });
  await seedTaxonomy(id);
  return created!;
}

async function ensureFolders(wsId: string, ownerId: string) {
  const map = new Map<string, string>();
  let position = 0;
  for (const root of FOLDER_TREE) {
    const [existing] = await db
      .select()
      .from(folder)
      .where(and(eq(folder.workspaceId, wsId), eq(folder.name, root.name)))
      .limit(1);
    let rootId = existing?.id;
    if (!rootId) {
      const [created] = await db
        .insert(folder)
        .values({
          id: newId(),
          workspaceId: wsId,
          name: root.name,
          position: position++,
          createdBy: ownerId,
        })
        .returning();
      rootId = created!.id;
    }
    map.set(root.name, rootId);
    for (const child of root.children ?? []) {
      const [childExisting] = await db
        .select()
        .from(folder)
        .where(
          and(
            eq(folder.workspaceId, wsId),
            eq(folder.name, child),
            eq(folder.parentId, rootId),
          ),
        )
        .limit(1);
      if (childExisting) {
        map.set(child, childExisting.id);
      } else {
        const [created] = await db
          .insert(folder)
          .values({
            id: newId(),
            workspaceId: wsId,
            parentId: rootId,
            name: child,
            position: position++,
            createdBy: ownerId,
          })
          .returning();
        map.set(child, created!.id);
      }
    }
  }
  return map;
}

async function ensureTag(wsId: string, name: string) {
  const slug = slugify(name) || name.toLowerCase();
  const [existing] = await db
    .select()
    .from(tag)
    .where(and(eq(tag.workspaceId, wsId), eq(tag.slug, slug)))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(tag)
    .values({ id: newId(), workspaceId: wsId, name, slug })
    .returning();
  return created!;
}

async function seedAsset(
  wsId: string,
  ownerId: string,
  entry: SeedAsset,
  folderMap: Map<string, string>,
) {
  const [existing] = await db
    .select({ id: asset.id })
    .from(asset)
    .where(and(eq(asset.workspaceId, wsId), eq(asset.originalFilename, entry.file)))
    .limit(1);
  if (existing) return existing.id;

  const buffer = await readFile(
    fileURLToPath(new URL(`../seed/assets/${entry.file}`, import.meta.url)),
  );
  const isVideo = entry.file.endsWith(".mp4") || entry.file.endsWith(".mov");
  const mime = isVideo ? (entry.file.endsWith(".mov") ? "video/quicktime" : "video/mp4") : "image/jpeg";
  const id = newId();
  const storage = getStorage();
  const ext = entry.file.split(".").pop() ?? "bin";
  const key = originalKey(wsId, id, ext);
  await storage.put(key, buffer, mime);

  let width: number | null = null;
  let height: number | null = null;
  let durationMs: number | null = null;
  let thumbhash: string | null = null;
  let camera: string | null = null;
  let lat: number | null = null;
  let lng: number | null = null;
  let capturedAt = new Date(`${entry.capturedAt}T10:00:00.000Z`);
  const renditions: Array<{
    variant: string;
    key: string;
    width: number;
    height: number;
    format: string;
    size: number;
  }> = [];

  if (isVideo) {
    const probe = await probeVideo(buffer);
    width = probe.width;
    height = probe.height;
    durationMs = probe.durationMs;
    camera = probe.camera;
    if (probe.capturedAt) capturedAt = probe.capturedAt;
    const posterJpeg = await videoPoster(buffer);
    const poster = await processImage(posterJpeg);
    thumbhash = poster.thumbhash;
    const posterKey = renditionKey(wsId, id, "poster", "webp");
    await storage.put(posterKey, poster.preview.buffer, "image/webp");
    renditions.push({
      variant: "poster",
      key: posterKey,
      width: poster.preview.width,
      height: poster.preview.height,
      format: "webp",
      size: poster.preview.buffer.length,
    });
    for (const [variant, rendition] of [
      ["thumb", poster.thumb],
      ["preview", poster.preview],
    ] as const) {
      const rKey = renditionKey(wsId, id, variant, "webp");
      await storage.put(rKey, rendition.buffer, "image/webp");
      renditions.push({
        variant,
        key: rKey,
        width: rendition.width,
        height: rendition.height,
        format: "webp",
        size: rendition.buffer.length,
      });
    }
    const videoBuffer = await videoPreview(buffer);
    const videoKey = renditionKey(wsId, id, "video", "mp4");
    await storage.put(videoKey, videoBuffer, "video/mp4");
    renditions.push({
      variant: "video",
      key: videoKey,
      width: 720,
      height: 405,
      format: "mp4",
      size: videoBuffer.length,
    });
  } else {
    const processed = await processImage(buffer);
    width = processed.metadata.width;
    height = processed.metadata.height;
    thumbhash = processed.thumbhash;
    camera = processed.metadata.camera;
    lat = processed.metadata.lat;
    lng = processed.metadata.lng;
    if (processed.metadata.capturedAt) capturedAt = processed.metadata.capturedAt;
    for (const [variant, rendition] of [
      ["thumb", processed.thumb],
      ["preview", processed.preview],
    ] as const) {
      const rKey = renditionKey(wsId, id, variant, "webp");
      await storage.put(rKey, rendition.buffer, "image/webp");
      renditions.push({
        variant,
        key: rKey,
        width: rendition.width,
        height: rendition.height,
        format: "webp",
        size: rendition.buffer.length,
      });
    }
  }

  await db.insert(asset).values({
    id,
    workspaceId: wsId,
    folderId: folderMap.get(entry.folder) ?? null,
    uploadedBy: ownerId,
    kind: isVideo ? "video" : "image",
    status: "ready",
    title: entry.title,
    credit: "Mayotte Tourisme",
    locationName: entry.location,
    lat,
    lng,
    capturedAt,
    camera,
    originalFilename: entry.file,
    mimeType: mime,
    sizeBytes: buffer.length,
    width,
    height,
    durationMs,
    checksum: sha256(buffer),
    thumbhash,
    aiStatus: "pending",
    originalKey: key,
  });

  await db.insert(assetRendition).values(
    renditions.map((rendition) => ({
      id: newId(),
      assetId: id,
      variant: rendition.variant,
      key: rendition.key,
      width: rendition.width,
      height: rendition.height,
      format: rendition.format,
      sizeBytes: rendition.size,
    })),
  );

  for (const name of entry.tags) {
    const tagRow = await ensureTag(wsId, name);
    await db
      .insert(assetTag)
      .values({ assetId: id, tagId: tagRow.id, source: "manual" })
      .onConflictDoNothing();
  }

  return id;
}

async function seedSuggestions(wsId: string, assetIds: string[]) {
  const [ws] = await db
    .select({ aiProvider: workspace.aiProvider })
    .from(workspace)
    .where(eq(workspace.id, wsId))
    .limit(1);
  if (!ws || ws.aiProvider !== "stub") {
    console.log(
      "AI provider is not the stub; run the AI worker or the backfill action to generate real suggestions.",
    );
    return;
  }
  const provider = createTaggingProvider("stub");
  for (const assetId of assetIds) {
    const [row] = await db
      .select({
        title: asset.title,
        tags: sql<string>`coalesce((select string_agg(t.name, ' ') from asset_tag at join tag t on t.id = at.tag_id where at.asset_id = ${asset.id}), '')`,
        folderName: sql<string>`(select f.name from folder f where f.id = ${asset.folderId})`,
      })
      .from(asset)
      .where(eq(asset.id, assetId))
      .limit(1);
    if (!row) continue;
    const results = await provider.tag({
      frames: [],
      taxonomy: DEFAULT_TAXONOMY.map((label) => ({ ...label })),
      hints: {
        title: row.title,
        folderName: String(row.folderName ?? ""),
        tags: String(row.tags ?? "").split(" ").filter(Boolean),
      },
    });
    await createSuggestionsForAsset(wsId, assetId, provider.model, results);
  }
}

async function seedShare(wsId: string, ownerId: string, assetIds: string[]) {
  const [existing] = await db
    .select({ id: share.id })
    .from(share)
    .where(and(eq(share.workspaceId, wsId), eq(share.title, "Sélection randonnée")))
    .limit(1);
  if (existing) return;
  const id = newId();
  const cover = assetIds[0];
  const selected = assetIds.slice(0, 4);
  if (!cover || selected.length === 0) return;
  await db.insert(share).values({
    id,
    workspaceId: wsId,
    createdBy: ownerId,
    publicId: publicId(12),
    accessMode: "workspace",
    title: "Sélection randonnée",
    description: "Quelques images pour illustrer les sentiers et points de vue de Mayotte.",
    coverAssetId: cover,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    allowDownload: true,
  });
  await db.insert(shareItem).values(
    selected.map((assetId, position) => ({ shareId: id, assetId, position })),
  );
}

async function main() {
  const owner = await ensureUser("admin@phobos.local", "password123", "Camille Roux");
  await ensureUser("lea@phobos.local", "password123", "Léa Bénard");
  await ensureUser("viewer@phobos.local", "password123", "Yann Ali");
  const ws = await ensureWorkspace(owner.id);
  await seedTaxonomy(ws.id);

  const [lea] = await db.select().from(user).where(eq(user.email, "lea@phobos.local")).limit(1);
  const [viewer] = await db.select().from(user).where(eq(user.email, "viewer@phobos.local")).limit(1);
  for (const [member, role] of [
    [lea, "contributor"],
    [viewer, "viewer"],
  ] as const) {
    if (!member) continue;
    const [existing] = await db
      .select()
      .from(membership)
      .where(and(eq(membership.workspaceId, ws.id), eq(membership.userId, member.id)))
      .limit(1);
    if (!existing) {
      await db.insert(membership).values({
        id: newId(),
        workspaceId: ws.id,
        userId: member.id,
        role,
      });
    }
  }

  const folderMap = await ensureFolders(ws.id, owner.id);
  const assetIds: string[] = [];
  for (const entry of manifest) {
    const id = await seedAsset(ws.id, owner.id, entry, folderMap);
    if (id) assetIds.push(id);
  }
  await seedSuggestions(ws.id, assetIds);
  await seedShare(ws.id, owner.id, assetIds);

  console.log(`Seeded workspace ${ws.name} (${ws.id}) with ${assetIds.length} assets.`);
  console.log("Login: admin@phobos.local / password123");
  await sqlClient.end();
}

main().catch(async (error) => {
  console.error(error);
  await sqlClient.end();
  process.exit(1);
});
