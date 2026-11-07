import { describe, expect, it } from "vitest";
import { DEFAULT_TAXONOMY, can, slugify } from "./index";

describe("permissions", () => {
  it("lets viewers read but not upload or edit", () => {
    expect(can("viewer", "media:read")).toBe(true);
    expect(can("viewer", "media:download")).toBe(true);
    expect(can("viewer", "media:upload")).toBe(false);
    expect(can("viewer", "media:edit")).toBe(false);
    expect(can("viewer", "shares:create")).toBe(false);
  });

  it("lets contributors upload and share but not manage members", () => {
    expect(can("contributor", "media:upload")).toBe(true);
    expect(can("contributor", "shares:create")).toBe(true);
    expect(can("contributor", "members:manage")).toBe(false);
  });

  it("gives owners every capability", () => {
    expect(can("owner", "workspace:manage")).toBe(true);
    expect(can("owner", "ai:manage")).toBe(true);
    expect(can("owner", "media:delete_any")).toBe(true);
  });
});

describe("taxonomy and slugs", () => {
  it("normalizes French accents into stable slugs", () => {
    expect(slugify("Randonnée en forêt")).toBe("randonnee-en-foret");
  });

  it("ships the tourism labels needed by the brief", () => {
    const keys = DEFAULT_TAXONOMY.map((label) => label.key);
    expect(keys).toEqual(expect.arrayContaining(["hiking", "mountain", "nature"]));
  });
});
