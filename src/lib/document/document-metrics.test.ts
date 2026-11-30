import { describe, expect, it } from "vitest";
import { DOCUMENT_LINE_HEIGHT, mixHex, pdfLineHeight } from "./document-metrics";

describe("document metrics", () => {
  it("mixes a foreground weight over the page background", () => {
    expect(mixHex("#000000", "#ffffff", 0.25)).toBe("#404040");
    expect(mixHex("#ffffff", "#000000", 0)).toBe("#ffffff");
  });

  it("scales pdfmake line height so the font box matches the CSS line height", () => {
    const serif = pdfLineHeight("serif");
    const sans = pdfLineHeight("sans");
    expect(serif).toBeGreaterThan(1);
    expect(sans).toBeGreaterThan(1);
    expect(serif).not.toBe(sans);
    expect(serif * ((1825 - -443) / 2048)).toBeCloseTo(DOCUMENT_LINE_HEIGHT);
  });
});
