import { describe, expect, it } from "vitest";
import { DEFAULT_TAXONOMY } from "@phobos/core";
import { createTaggingProvider } from "./index";

describe("stub tagging provider", () => {
  it("suggests content tags from hints for a hiking image", async () => {
    const provider = createTaggingProvider("stub");
    const results = await provider.tag({
      frames: [],
      taxonomy: DEFAULT_TAXONOMY,
      hints: {
        title: "Randonnée en forêt",
        tags: ["randonnée", "forêt", "nature"],
      },
    });
    const keys = results.map((result) => result.key);
    expect(keys).toEqual(expect.arrayContaining(["hiking", "forest", "nature"]));
  });

  it("returns no suggestions when AI is disabled", async () => {
    const provider = createTaggingProvider("disabled");
    const results = await provider.tag({
      frames: [],
      taxonomy: DEFAULT_TAXONOMY,
    });
    expect(results).toEqual([]);
  });
});
