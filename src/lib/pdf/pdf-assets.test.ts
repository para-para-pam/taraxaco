import { describe, expect, it, vi } from "vitest";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";
import { createDeferred } from "@/testing/deferred";
import { preparePdfAssets } from "./pdf-assets";

const decoder = vi.hoisted(() => ({ measure: vi.fn() }));
vi.mock("./pdf-measured-layout", () => decoder);

const dimensions = { contentWidthPt: 400, contentHeightPt: 600, definitions: new Map() };
const imageUrl = (index: number) => `data:image/png;base64,${btoa(`image-${index}`)}`;

describe("PDF asset preparation", () => {
  it("bounds image decoding, deduplicates sources, and preserves their source identity", async () => {
    const gate = createDeferred<void>();
    let active = 0;
    let peak = 0;
    let started = 0;
    decoder.measure.mockImplementation(async () => {
      active += 1;
      peak = Math.max(peak, active);
      started += 1;
      await gate.promise;
      active -= 1;
      return [{ items: [{ type: "image", item: { _width: 2, _height: 1 } }] }];
    });
    const source = Array.from({ length: 10 }, (_, index) => `![${index}](${imageUrl(index)})`);
    const tree = parseMarkdown(
      [...source, source[0], "![remote](https://example.com/a.png)"].join("\n\n"),
    );
    const prepared = preparePdfAssets(tree.children, dimensions);
    await vi.waitFor(() => expect(started).toBe(4));
    expect(active).toBe(4);
    gate.resolve();
    const images = await prepared;

    expect(peak).toBe(4);
    expect(started).toBe(10);
    expect(images.size).toBe(10);
    for (let index = 0; index < 10; index += 1) {
      expect(images.get(imageUrl(index))).toEqual({ image: imageUrl(index), width: 2, height: 1 });
    }
  });

  it("isolates decoder failures and ignores raw HTML and unused footnotes", async () => {
    decoder.measure.mockRejectedValue(new Error("Invalid image"));
    const tree = parseMarkdown(
      `![bad](${imageUrl(0)})\n\n[^unused]: ![unused](${imageUrl(1)})\n\n<img src="${imageUrl(2)}">`,
    );
    const images = await preparePdfAssets(tree.children, dimensions);
    expect([...images]).toEqual([[imageUrl(0), null]]);
  });
});
