import { describe, expect, it } from "vitest";
import { getPreviewPixelRatio } from "./pdf-preview-raster";

describe("getPreviewPixelRatio", () => {
  it("caps high device pixel ratios to limit canvas memory", () => {
    expect(getPreviewPixelRatio(2)).toBe(1.5);
    expect(getPreviewPixelRatio(3)).toBe(1.5);
  });

  it("preserves lower device pixel ratios", () => {
    expect(getPreviewPixelRatio(1)).toBe(1);
  });

  it("reduces raster resolution when the preview is zoomed out", () => {
    expect(getPreviewPixelRatio(2, 0.5)).toBe(1);
    expect(getPreviewPixelRatio(1, 0.5)).toBe(0.5);
  });

  it("uses one when the device pixel ratio is unavailable", () => {
    expect(getPreviewPixelRatio(0)).toBe(1);
  });
});
