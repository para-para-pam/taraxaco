import { describe, expect, it } from "vitest";
import {
  DEFAULT_MARGINS,
  DEFAULT_STYLES,
  type DocumentStyles,
  type PageMargins,
} from "@/lib/document-store";
import {
  buildDocumentPageCss,
  getPaperDimensionsMm,
} from "@/lib/paper";

describe("getPaperDimensionsMm", () => {
  it("returns A4 and Letter sizes in millimetres", () => {
    expect(getPaperDimensionsMm("a4", "portrait")).toEqual({
      widthMm: 210,
      heightMm: 297,
    });
    expect(getPaperDimensionsMm("a4", "landscape")).toEqual({
      widthMm: 297,
      heightMm: 210,
    });
    expect(getPaperDimensionsMm("letter", "portrait")).toEqual({
      widthMm: 216,
      heightMm: 279,
    });
    expect(getPaperDimensionsMm("letter", "landscape")).toEqual({
      widthMm: 279,
      heightMm: 216,
    });
  });
});

describe("buildDocumentPageCss", () => {
  const margins: PageMargins = { ...DEFAULT_MARGINS };
  const styles: DocumentStyles = { ...DEFAULT_STYLES };

  it("emits @page size and margins for A4 portrait", () => {
    const css = buildDocumentPageCss({
      paperSize: "a4",
      orientation: "portrait",
      margins,
      styles,
    });

    expect(css).toContain("@page");
    expect(css).toMatch(/size:\s*210mm\s+297mm/);
    expect(css).toMatch(/margin:\s*20mm\s+20mm\s+20mm\s+20mm/);
  });

  it("emits landscape letter size and custom margins", () => {
    const css = buildDocumentPageCss({
      paperSize: "letter",
      orientation: "landscape",
      margins: { top: 10, right: 12, bottom: 14, left: 16 },
      styles,
    });

    expect(css).toMatch(/size:\s*279mm\s+216mm/);
    expect(css).toMatch(/margin:\s*10mm\s+12mm\s+14mm\s+16mm/);
  });

  it("includes typography, break rules, and heading sizes through h6", () => {
    const css = buildDocumentPageCss({
      paperSize: "a4",
      orientation: "portrait",
      margins,
      styles: {
        ...styles,
        heading1Size: 32,
        heading2Size: 24,
        heading3Size: 18,
        paragraphSize: 16,
        background: "#ffffff",
        foreground: "#111111",
        font: "serif",
      },
    });

    expect(css).toContain("font-size: 32px");
    expect(css).toContain("font-size: 24px");
    expect(css).toContain("font-size: 18px");
    expect(css).toContain("font-size: 16px");
    expect(css).toContain("h4");
    expect(css).toContain("h5");
    expect(css).toContain("h6");
    expect(css).toContain("break-after: avoid");
    expect(css).toContain("break-inside: avoid");
    expect(css).toContain("background-color: #ffffff");
    expect(css).toContain("color: #111111");
    expect(css).toMatch(/Iowan Old Style|Georgia|serif/);
    // Paged.js moves content into `.pagedjs_page_content`; selectors must hit that.
    expect(css).toContain(".pagedjs_page_content h1");
    expect(css).toContain(".pagedjs_page_content p");
    expect(css).toContain(".pagedjs_page_content table");
  });
});

