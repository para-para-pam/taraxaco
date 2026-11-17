import { describe, expect, it } from "vitest";
import { computePreviewScale } from "./use-preview-zoom";

describe("computePreviewScale", () => {
  it("fits the page within the container width minus padding", () => {
    // Paper 794px, container 500px, padding 32 → available 468 → scale ≈ 0.589
    expect(computePreviewScale("fit", 500, 794, 32)).toBeCloseTo(468 / 794, 5);
  });

  it("does not upscale past 100% in fit mode", () => {
    expect(computePreviewScale("fit", 2000, 794, 32)).toBe(1);
  });

  it("uses explicit zoom percentages", () => {
    expect(computePreviewScale(50, 800, 794)).toBe(0.5);
    expect(computePreviewScale(100, 800, 794)).toBe(1);
    expect(computePreviewScale(150, 800, 794)).toBe(1.5);
  });
});
