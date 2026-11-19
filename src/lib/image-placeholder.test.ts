import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { IMAGE_PLACEHOLDER_DATA_URL } from "./image-placeholder";

describe("image placeholder", () => {
  it("matches the committed PNG and is 320 by 180", () => {
    const file = fs.readFileSync(
      path.resolve("src/assets/image-placeholder.png"),
    );
    const encoded = IMAGE_PLACEHOLDER_DATA_URL.split(",")[1] ?? "";
    const decoded = Buffer.from(encoded, "base64");
    expect(Buffer.compare(file, decoded)).toBe(0);
    expect(decoded.readUInt32BE(16)).toBe(320);
    expect(decoded.readUInt32BE(20)).toBe(180);
  });
});
