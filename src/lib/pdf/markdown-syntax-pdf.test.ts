import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { demoSentinels } from "@/testing/markdown-syntax-cases";
import { openPdfBlob, openSyntaxPdf, syntaxSettings } from "@/testing/pdf-syntax-harness";
import { processDocument } from "@/lib/processing/process-document";

mockLocalPdfFonts();

describe("Markdown syntax / generated PDF", () => {
  it("P09 task checkbox glyphs survive the bundled fonts", async () => {
    const result = await openSyntaxPdf("- [x] Done\n- [ ] Open");
    try {
      const text = result.pages.map((page) => page.text).join(" ");
      expect(text).toContain("☑");
      expect(text).toContain("☐");
    } finally {
      await result.destroy();
    }
  });

  it("P10 entities and accented text survive PDF encoding", async () => {
    const result = await openSyntaxPdf("Rīga &amp; &#169; café");
    try {
      expect(result.pages.map((page) => page.text).join(" ")).toBe("Rīga & © café");
    } finally {
      await result.destroy();
    }
  });

  it("P01 base and GFM text survives real PDF generation", async () => {
    const result = await openSyntaxPdf(
      "# Meadow\n\n*Italic* **Strong** ~~Revised~~ `inline`\n\n> Quote\n\n57. Ordered\n\n- [x] Done\n- [ ] Open\n\n```ts\n  const x = 1;\n```\n\n| Field | Value |\n| --- | --- |\n| **Bold** | a\\|b |",
    );
    try {
      const text = result.pages.map((page) => page.text).join(" ");
      for (const value of [
        "Meadow",
        "Italic",
        "Strong",
        "Revised",
        "inline",
        "Quote",
        "57.",
        "Ordered",
        "Done",
        "Open",
        "const x = 1;",
        "Field",
        "Value",
        "Bold",
        "a|b",
      ])
        expect(text, value).toContain(value);
      expect(text).not.toContain("**");
      expect(text).not.toContain("~~");
    } finally {
      await result.destroy();
    }
  });

  it("P02 external email reference and heading links become PDF annotations", async () => {
    const result = await openSyntaxPdf(
      "# Meadow\n\n[External](https://example.com/docs) <hello@example.com> [Reference][g] [Jump](#meadow)\n\n[g]: https://example.com/reference",
    );
    try {
      const annotations = result.pages.flatMap((page) => page.annotations);
      for (const url of [
        "https://example.com/docs",
        "mailto:hello@example.com",
        "https://example.com/reference",
      ])
        expect(
          annotations.some((annotation) => annotation.url === url),
          url,
        ).toBe(true);
      const destinations = await result.pdf.getDestinations();
      expect(destinations.has("heading-meadow")).toBe(true);
      expect(annotations.some((annotation) => annotation.dest === "heading-meadow")).toBe(true);
    } finally {
      await result.destroy();
    }
  });

  it("P03 complete demo passes through the production blob entry point using local fonts", async () => {
    // Replace only asset transport. Parser, font registration, converter and PDF
    // engine remain real; any attempted non-font request fails this test.
    const requests: string[] = [];
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      requests.push(url);
      const filename = url.split("/").at(-1);
      if (!filename || !/^(Roboto|LiberationSerif|LiberationMono)-[A-Za-z]+\.ttf$/.test(filename))
        throw new Error(`Unexpected resource: ${url}`);
      const bytes = readFileSync(`src/assets/fonts/${filename}`);
      return new Response(new Uint8Array(bytes));
    });
    try {
      const { blob } = await processDocument({
        ...syntaxSettings,
        markdown: readFileSync("docs/demo.md", "utf8"),
      });
      expect(blob.type).toBe("application/pdf");
      expect(requests).toHaveLength(8);
      expect(requests.some((url) => url.startsWith("https://example.com"))).toBe(false);
      const result = await openPdfBlob(blob);
      try {
        expect(result.pages.length).toBeGreaterThan(1);
        const text = result.pages.map((page) => page.text).join(" ");
        for (const sentinel of demoSentinels) expect(text, sentinel).toContain(sentinel);
        expect(text).not.toContain("A fenced-looking block that is actually an HTML block.");
      } finally {
        await result.destroy();
      }
    } finally {
      fetch.mockRestore();
    }
  });

  it("P04 table center and right alignment survive PDF layout", async () => {
    const result = await openSyntaxPdf(
      "| Left | Center | Right |\n| :--- | :---: | ---: |\n| A | B | C |",
    );
    try {
      const page = result.pages[0]!;
      const a = page.items.find((item) => item.str === "A");
      const b = page.items.find((item) => item.str === "B");
      const c = page.items.find((item) => item.str === "C");
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      expect(c).toBeDefined();
      const pageWidth = page.page.getViewport({ scale: 1 }).width;
      const contentWidth =
        pageWidth - ((syntaxSettings.margins.left + syntaxSettings.margins.right) * 72) / 25.4;
      const columnWidth = contentWidth / 3;
      expect(
        b!.transform[4] - a!.transform[4],
        "centered B must move beyond the next column's left edge",
      ).toBeGreaterThan(columnWidth + 30);
      expect(
        c!.transform[4] - a!.transform[4],
        "right-aligned C must reach the third column's right edge",
      ).toBeGreaterThan(columnWidth * 2 + 60);
    } finally {
      await result.destroy();
    }
  });
});
