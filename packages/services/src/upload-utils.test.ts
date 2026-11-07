import { describe, expect, it } from "vitest";
import { extensionFromMime, sha256 } from "./upload-utils";

describe("upload utils", () => {
  it("maps supported media types to extensions", () => {
    expect(extensionFromMime("image/jpeg")).toBe("jpg");
    expect(extensionFromMime("video/quicktime")).toBe("mov");
    expect(extensionFromMime("application/pdf")).toBe("bin");
  });

  it("hashes identical bytes to the same checksum", () => {
    expect(sha256(Buffer.from("phobos"))).toBe(sha256(Buffer.from("phobos")));
    expect(sha256(Buffer.from("a"))).not.toBe(sha256(Buffer.from("b")));
  });
});
