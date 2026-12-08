import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { openSyntaxPdf, records, syntaxSettings } from "@/testing/pdf-syntax-harness";
import { IMAGE_PLACEHOLDER_DATA_URL } from "@/lib/document/image-placeholder";
import { mmToPt } from "./pdf-units";
import { markdownToPdfDefinition } from "./markdown-to-pdf-definition";

mockLocalPdfFonts();

// A 2×1 opaque PNG, deliberately distinct from the 320×180 placeholder.
const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAADUlEQVR4nGP4zwAE/wEHAAH/4iOeWQAAAABJRU5ErkJggg==";

describe("embedded Markdown images", () => {
  registerPreservesEmbeddedPixelsInTheSharedPreviewExportDefinitionSTests();

  it(
    "embeds the actual PNG in the generated preview/export PDF",
    testEmbedsTheActualPNGInTheGeneratedPreviewExportPDF,
  );

  registerFitsABase64SWithinThePageWhilePreservingItsAspectRatioTests();

  registerKeepsUnsupportedOrInvalidSourcesAsLocalPlaceholdersSTests();
});

async function testEmbedsTheActualPNGInTheGeneratedPreviewExportPDF() {
  const result = await openSyntaxPdf(`![quite](${png})\n\nText[^n].\n\n[^n]: A note.`);
  try {
    expect(result.pages[0]!.images).toContainEqual({ width: 2, height: 1 });
  } finally {
    await result.destroy();
  }
}

function registerPreservesEmbeddedPixelsInTheSharedPreviewExportDefinitionSTests() {
  it.each([
    `![quite](${png})`,
    `![quite][image]\n\n[image]: ${png}`,
    `![quite](${png})\n\nText[^n].\n\n[^n]: A note.`,
    `Text[^n].\n\n[^n]: ![quite](${png})`,
  ])("preserves embedded pixels in the shared preview/export definition: %s", async (markdown) => {
    const definition = await markdownToPdfDefinition({ ...syntaxSettings, markdown });
    const images = records(definition.content).filter((node) => node.image);
    expect(images).toHaveLength(1);
    expect(images[0]!.image).toBe(png);
  });
}

function registerFitsABase64SWithinThePageWhilePreservingItsAspectRatioTests() {
  it.each(["png", "jpg"])(
    "fits a base64 %s within the page while preserving its aspect ratio",
    async (format) => {
      const url = `data:image/${format};base64,${readFileSync(`src/testing/fixtures/embedded-image.${format}`).toString("base64")}`;
      const definition = await markdownToPdfDefinition({
        ...syntaxSettings,
        markdown: `![quite](${url})`,
      });
      const image = records(definition.content).find((node) => node.image)!;
      expect(image.image).toBe(url);
      expect(Number(image.width)).toBeGreaterThan(0);
      expect(Number(image.height)).toBeGreaterThan(0);
      expect(Number(image.width)).toBeLessThanOrEqual(mmToPt(170));
      expect(Number(image.height)).toBeLessThanOrEqual(mmToPt(257));
      expect(Number(image.width) / Number(image.height)).toBeCloseTo(2 / 3);
    },
  );
}

function registerKeepsUnsupportedOrInvalidSourcesAsLocalPlaceholdersSTests() {
  it.each([
    "data:image/png;base64,bm90IGFuIGltYWdl",
    "data:image/svg+xml;base64,PHN2Zy8+",
    "https://example.com/image.png",
    "javascript:alert(1)",
  ])("keeps unsupported or invalid sources as local placeholders: %s", async (url) => {
    const definition = await markdownToPdfDefinition({
      ...syntaxSettings,
      markdown: `![quite](${url})`,
    });
    expect(records(definition.content).find((node) => node.image)?.image).toBe(
      IMAGE_PLACEHOLDER_DATA_URL,
    );
  });
}
