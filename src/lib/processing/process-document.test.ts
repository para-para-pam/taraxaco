import { expect, it } from "vitest";
import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { openPdfBlob, syntaxSettings } from "@/testing/pdf-syntax-harness";
import { processDocument } from "./process-document";

mockLocalPdfFonts();

it("rejects empty documents", async () => {
  await expect(processDocument({ ...syntaxSettings, markdown: "  " })).rejects.toThrow("empty");
});

it("reuses parsed Markdown across settings changes while regenerating the PDF", async () => {
  const input = { ...syntaxSettings, markdown: "# Meadow\n\nBody[^n].\n\n[^n]: Note" };
  const first = await processDocument(input);
  const second = await processDocument({ ...input, orientation: "landscape" });
  expect(second.document).toBe(first.document);
  const received = structuredClone(second.document);
  const heading = received.tree.children[0];
  if (heading.type !== "heading") throw new Error("Invalid fixture");
  expect(received.structure.headingIds.get(heading)).toBe("heading-meadow");
  const pdf = await openPdfBlob(second.blob);
  try {
    expect(pdf.pages[0].text).toContain("Note");
    const page = await pdf.pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    expect(viewport.width).toBeGreaterThan(viewport.height);
  } finally {
    await pdf.destroy();
  }
  const replacement = await processDocument({ ...input, markdown: "# Replacement" });
  expect(replacement.document).not.toBe(first.document);
  expect(replacement.document.structure.footnotes.size).toBe(0);
});
