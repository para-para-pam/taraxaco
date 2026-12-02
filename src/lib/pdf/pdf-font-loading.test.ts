import pdfMake from "pdfmake/build/pdfmake";
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { processDocument } from "@/lib/processing/process-document";
import { openPdfBlob, syntaxSettings } from "@/testing/pdf-syntax-harness";

afterEach(() => vi.restoreAllMocks());

it("shares font downloads between footnote measurement and final rendering", async () => {
  const requests: string[] = [];
  const registerFiles = vi.spyOn(pdfMake, "addVirtualFileSystem");
  const registerFamilies = vi.spyOn(pdfMake, "addFonts");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const filename = url.split("/").at(-1)!;
    if (!/^(Roboto|LiberationMono)-[A-Za-z]+\.ttf$/.test(filename))
      throw new Error(`Unexpected resource: ${url}`);
    requests.push(filename);
    return new Response(new Uint8Array(readFileSync(`src/assets/fonts/${filename}`)));
  });
  const { blob } = await processDocument({
    ...syntaxSettings,
    styles: { ...syntaxSettings.styles, font: "sans" },
    markdown:
      "# Heading\n\nBody **bold** *italic* ***both***[^n].\n\n[^n]: Footnote `code` and **bold** *italic* ***both***.",
  });
  expect(registerFiles).toHaveBeenCalledTimes(2);
  expect(registerFamilies).toHaveBeenCalledTimes(2);
  const result = await openPdfBlob(blob);
  try {
    expect(result.pages.map((page) => page.text).join(" ")).toContain("Footnote code");
    expect(requests.sort((a, b) => a.localeCompare(b))).toEqual([
      "LiberationMono-Bold.ttf",
      "LiberationMono-BoldItalic.ttf",
      "LiberationMono-Italic.ttf",
      "LiberationMono-Regular.ttf",
      "Roboto-Italic.ttf",
      "Roboto-Medium.ttf",
      "Roboto-MediumItalic.ttf",
      "Roboto-Regular.ttf",
    ]);
  } finally {
    await result.destroy();
  }
});
