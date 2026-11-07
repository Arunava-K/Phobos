import { loadSharedEnv } from "@phobos/config";
import sharp from "sharp";

export interface TaxonomyLabelInput {
  key: string;
  labelFr: string;
  labelEn: string;
  promptEn: string;
  category: string;
  threshold: number;
}

export interface TaggingHints {
  title?: string | null;
  folderName?: string | null;
  tags?: string[];
}

export interface TaggingInput {
  frames: Buffer[];
  taxonomy: TaxonomyLabelInput[];
  hints?: TaggingHints;
}

export interface TaggingResult {
  key: string;
  confidence: number;
  source: string;
}

export interface TaggingProvider {
  id: string;
  model: string;
  tag(input: TaggingInput): Promise<TaggingResult[]>;
}

function aggregate(
  scores: Map<string, number>,
  taxonomy: TaxonomyLabelInput[],
  minConfidence: number,
  source: string,
): TaggingResult[] {
  const byKey = new Map(taxonomy.map((label) => [label.key, label]));
  return [...scores.entries()]
    .map(([key, confidence]) => ({ key, confidence, source }))
    .filter((result) => {
      const label = byKey.get(result.key);
      return label && result.confidence >= Math.max(minConfidence, label.threshold * 0.6);
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 8);
}

class StubProvider implements TaggingProvider {
  id = "stub";
  model = "phobos-stub-v1";

  async tag(input: TaggingInput): Promise<TaggingResult[]> {
    const text = [
      input.hints?.title,
      input.hints?.folderName,
      ...(input.hints?.tags ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matches: Array<[string, number]> = [];
    const add = (key: string, score: number) => {
      if (input.taxonomy.some((label) => label.key === key)) matches.push([key, score]);
    };

    if (/randonn|hiking|trail|sentier/.test(text)) add("hiking", 0.86);
    if (/for[eê]t|forest|arbre|tree/.test(text)) add("forest", 0.84);
    if (/montagne|mountain|peak|sommet/.test(text)) add("mountain", 0.82);
    if (/cascade|waterfall|chute/.test(text)) add("waterfall", 0.88);
    if (/plage|beach|sable/.test(text)) add("beach", 0.86);
    if (/lagon|lagoon/.test(text)) add("lagoon", 0.87);
    if (/mangrove/.test(text)) add("mangrove", 0.85);
    if (/oc[eé]an|ocean|mer|sea/.test(text)) add("ocean", 0.8);
    if (/bateau|boat|pirogue/.test(text)) add("boat", 0.83);
    if (/oiseau|bird/.test(text)) add("bird", 0.82);
    if (/poisson|fish|requin/.test(text)) add("fish", 0.8);
    if (/patrimoine|heritage|mosqu|église|eglise/.test(text)) add("heritage", 0.8);
    if (/march[eé]|market/.test(text)) add("market", 0.82);
    if (/événement|evenement|event|festival/.test(text)) add("event", 0.8);
    if (/portrait|visage|personne/.test(text)) add("portrait", 0.78);
    if (/cuisine|food|repas|plat/.test(text)) add("food", 0.78);
    if (/architecture|b[aâ]timent|building/.test(text)) add("architecture", 0.78);
    if (/nature|paysage|landscape/.test(text)) add("nature", 0.8);

    if (matches.length === 0) {
      const first = input.taxonomy[0];
      const second = input.taxonomy[1];
      if (first) matches.push([first.key, 0.62]);
      if (second) matches.push([second.key, 0.58]);
    }

    return aggregate(new Map(matches), input.taxonomy, 0, "stub");
  }
}

type ClipModels = {
  processor: any;
  vision: any;
  tokenizer: any;
  textModel: any;
  RawImage: typeof import("@huggingface/transformers").RawImage;
};

function normalize(values: Float32Array | number[]): Float32Array {
  let norm = 0;
  for (const value of values) norm += value * value;
  norm = Math.sqrt(norm) || 1;
  return Float32Array.from(values, (value) => value / norm);
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] ?? 0) * (b[i] ?? 0);
  return sum;
}

function calibratedConfidence(cosine: number): number {
  const x = (cosine - 0.22) * 20;
  return 1 / (1 + Math.exp(-x));
}

class LocalClipProvider implements TaggingProvider {
  id = "local-clip";
  model: string;
  private modelsPromise: Promise<ClipModels> | null = null;
  private textCache = new Map<string, { keys: string[]; vectors: Float32Array[] }>();
  private minConfidence: number;

  constructor(model: string, minConfidence: number) {
    this.model = model;
    this.minConfidence = minConfidence;
  }

  private async getModels(): Promise<ClipModels> {
    if (this.modelsPromise) return this.modelsPromise;
    this.modelsPromise = (async () => {
      const env = loadSharedEnv();
      const transformers = await import("@huggingface/transformers");
      transformers.env.cacheDir = env.AI_CACHE_DIR;
      transformers.env.allowRemoteModels = true;
      const [processor, vision, tokenizer, textModel] = await Promise.all([
        transformers.AutoProcessor.from_pretrained(this.model),
        transformers.CLIPVisionModelWithProjection.from_pretrained(this.model, {
          dtype: "q8",
        }),
        transformers.AutoTokenizer.from_pretrained(this.model),
        transformers.CLIPTextModelWithProjection.from_pretrained(this.model, {
          dtype: "q8",
        }),
      ]);
      return { processor, vision, tokenizer, textModel, RawImage: transformers.RawImage };
    })();
    return this.modelsPromise;
  }

  private async textEmbeddings(labels: TaxonomyLabelInput[]) {
    const cacheKey = labels.map((label) => label.promptEn).join("|");
    const cached = this.textCache.get(cacheKey);
    if (cached) return cached;
    const { tokenizer, textModel } = await this.getModels();
    const inputs = await tokenizer(
      labels.map((label) => label.promptEn),
      { padding: true, truncation: true },
    );
    const { text_embeds } = await textModel(inputs);
    const dim = text_embeds.dims[1] as number;
    const vectors = labels.map((_, index) =>
      normalize(
        Array.from(
          (text_embeds.data as Float32Array).slice(index * dim, (index + 1) * dim),
        ),
      ),
    );
    const value = { keys: labels.map((label) => label.key), vectors };
    this.textCache.set(cacheKey, value);
    return value;
  }

  async tag(input: TaggingInput): Promise<TaggingResult[]> {
    const labels = input.taxonomy.filter((label) => label.promptEn.length > 0);
    if (labels.length === 0 || input.frames.length === 0) return [];
    const { processor, vision, RawImage } = await this.getModels();
    const { keys, vectors } = await this.textEmbeddings(labels);
    const scores = new Map<string, number>();

    for (const frame of input.frames.slice(0, 5)) {
      const resized = await sharp(frame)
        .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer();
      const image = await RawImage.fromBlob(new Blob([resized], { type: "image/jpeg" }));
      const inputs = await processor(image);
      const { image_embeds } = await vision(inputs);
      const vector = normalize(Array.from(image_embeds.data as Float32Array));
      keys.forEach((key, index) => {
        const cosine = dot(vector, vectors[index]!);
        scores.set(key, Math.max(scores.get(key) ?? -1, cosine));
      });
    }

    const ranked = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .filter(([key, cosine]) => {
        const label = labels.find((entry) => entry.key === key);
        return cosine >= 0.19 && label !== undefined;
      });

    if (ranked.length === 0) return [];
    return ranked
      .map(([key, cosine]) => ({
        key,
        confidence: calibratedConfidence(cosine),
        source: this.id,
      }))
      .filter((result) => result.confidence >= this.minConfidence)
      .slice(0, 5);
  }
}

const providerCache = new Map<string, TaggingProvider>();

export function createTaggingProvider(provider: "stub" | "local" | "disabled"): TaggingProvider {
  const cached = providerCache.get(provider);
  if (cached) return cached;
  const env = loadSharedEnv();
  let instance: TaggingProvider;
  if (provider === "disabled") {
    instance = {
      id: "disabled",
      model: "none",
      async tag() {
        return [];
      },
    };
  } else if (provider === "local") {
    instance = new LocalClipProvider(env.AI_MODEL, env.AI_MIN_CONFIDENCE);
  } else {
    instance = new StubProvider();
  }
  providerCache.set(provider, instance);
  return instance;
}

export { StubProvider, LocalClipProvider };
