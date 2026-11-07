import { describe, expect, it } from "vitest";
import { extensionFromMime, isImage, isVideo, sha256 } from "./index";

describe("media helpers", () => {
  it("separates image and video mime types", () => {
    expect(isImage("image/jpeg")).toBe(true);
    expect(isImage("image/heic")).toBe(true);
    expect(isVideo("video/mp4")).toBe(true);
    expect(isVideo("image/jpeg")).toBe(false);
  });

  it("maps mime types and hashes deterministically", () => {
    expect(extensionFromMime("image/jpeg")).toBe("jpg");
    expect(sha256(Buffer.from("same"))).toBe(sha256(Buffer.from("same")));
  });
});
