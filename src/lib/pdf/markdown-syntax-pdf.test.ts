import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { demoSentinels } from "@/testing/markdown-syntax-cases";
import { openPdfBlob, openSyntaxPdf, syntaxSettings } from "@/testing/pdf-syntax-harness";
import { createDocumentPdfBlob } from "./download-document-pdf";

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
      const blob = await createDocumentPdfBlob({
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

  it("P05 footnote is linked at the reference page bottom without body overlap", async () => {
    const result = await openSyntaxPdf(
      "BodySentinel[^n].\n\nFollowing body paragraph.\n\n[^n]: NoteSentinel stays on this page.",
    );
    try {
      const page = result.pages.find((page) => page.text.includes("BodySentinel"))!;
      const note = page.items.find((item) => item.str.includes("NoteSentinel"));
      const body = page.items.find((item) => item.str.includes("BodySentinel"))!;
      expect(note, "note text must appear on the reference page").toBeDefined();
      const height = page.page.getViewport({ scale: 1 }).height;
      expect(note!.transform[5], "note must sit in the bottom quarter of the page").toBeLessThan(
        height * 0.25,
      );
      expect(note!.transform[5]).toBeGreaterThanOrEqual(
        (syntaxSettings.margins.bottom * 72) / 25.4,
      );
      expect(note!.transform[5] + note!.height).toBeLessThan(body.transform[5] - body.height);
      const internalLinks = page.annotations.filter((annotation) => annotation.dest);
      expect(page.text).not.toMatch(/\bBack\b/);
      expect(internalLinks, "one forward reference annotation").toHaveLength(1);
      for (const link of internalLinks) {
        const destination =
          typeof link.dest === "string" ? await result.pdf.getDestination(link.dest) : link.dest;
        expect(destination).toBeTruthy();
      }
    } finally {
      await result.destroy();
    }
  });

  it("P06 footnote reservation moves a near-boundary reference and its note together", async () => {
    const lines = Array.from(
      { length: 46 },
      (_, index) => `BodyLine${String(index + 1).padStart(2, "0")}`,
    ).join("  \n");
    const noteText = Array.from(
      { length: 10 },
      (_, index) => `NoteLine${String(index + 1).padStart(2, "0")}`,
    ).join("  \n    ");
    const result = await openSyntaxPdf(`${lines}  \nBoundaryReference[^n].\n\n[^n]: ${noteText}`, {
      styles: { ...syntaxSettings.styles, paragraphSize: 16 },
    });
    try {
      const referencePage = result.pages.find((page) => page.text.includes("BoundaryReference"));
      expect(referencePage).toBeDefined();
      for (let index = 1; index <= 10; index++)
        expect(referencePage!.text).toContain(`NoteLine${String(index).padStart(2, "0")}`);
      const body = referencePage!.items.filter((item) =>
        /BodyLine|BoundaryReference/.test(item.str),
      );
      const notes = referencePage!.items.filter((item) => item.str.includes("NoteLine"));
      expect(Math.max(...notes.map((item) => item.transform[5] + item.height))).toBeLessThan(
        Math.min(...body.map((item) => item.transform[5] - item.height)),
      );
      expect(
        Math.min(...notes.map((item) => item.transform[5])),
        "reserved footnote area must end near the bottom margin",
      ).toBeLessThan((syntaxSettings.margins.bottom * 72) / 25.4 + 24);
      expect(
        referencePage!.annotations.filter((annotation) => annotation.dest).length,
        "reference must link to the note",
      ).toBe(1);
      const text = result.pages.map((page) => page.text).join(" ");
      for (let index = 1; index <= 46; index++)
        expect(text).toContain(`BodyLine${String(index).padStart(2, "0")}`);
    } finally {
      await result.destroy();
    }
  });

  it("P07 repeated references print the note once on each referencing page", async () => {
    const filler = Array.from({ length: 100 }, (_, index) => `Filler${index}  \n`).join("");
    const result = await openSyntaxPdf(
      `FirstReference[^n].\n\n${filler}\n\nLastReference[^n].\n\n[^n]: SharedNoteSentinel.`,
    );
    try {
      const first = result.pages.findIndex((page) => page.text.includes("FirstReference"));
      const last = result.pages.findIndex((page) => page.text.includes("LastReference"));
      expect(first).toBeGreaterThanOrEqual(0);
      expect(last).toBeGreaterThan(first);
      for (const index of [first, last]) {
        expect(
          result.pages[index]!.text.match(/SharedNoteSentinel/g) ?? [],
          "shared note must appear once on each reference page",
        ).toHaveLength(1);
        const links = result.pages[index]!.annotations.filter((annotation) => annotation.dest);
        expect(links).toHaveLength(1);
      }
      const destinations = await result.pdf.getDestinations();
      expect(destinations.size).toBeGreaterThanOrEqual(3);
    } finally {
      await result.destroy();
    }
  });

  it("P08 oversized footnote continues across pages without losing lines", async () => {
    const noteLines = Array.from(
      { length: 100 },
      (_, index) => `LongNote${String(index + 1).padStart(3, "0")}`,
    );
    const result = await openSyntaxPdf(`LongReference[^n].\n\n[^n]: ${noteLines.join("  \n    ")}`);
    try {
      const referencePage = result.pages.findIndex((page) => page.text.includes("LongReference"));
      expect(result.pages[referencePage]!.text).toContain("LongNote001");
      expect(
        result.pages[referencePage]!.annotations.filter((annotation) => annotation.dest).length,
        "long footnote must have a forward reference link",
      ).toBe(1);
      const notePages = result.pages.filter((page) => page.text.includes("LongNote"));
      expect(notePages.length).toBeGreaterThan(1);
      const text = result.pages.map((page) => page.text).join(" ");
      let previous = -1;
      for (const line of noteLines) {
        expect(text.match(new RegExp(line, "g")), line).toHaveLength(1);
        const index = text.indexOf(line);
        expect(index).toBeGreaterThan(previous);
        previous = index;
      }
      for (const page of notePages) {
        const height = page.page.getViewport({ scale: 1 }).height;
        for (const item of page.items.filter((item) => item.str.includes("LongNote"))) {
          expect(item.transform[5]).toBeGreaterThanOrEqual(
            (syntaxSettings.margins.bottom * 72) / 25.4,
          );
          // PDF.js font boxes include ascent beyond the baseline layout box.
          expect(item.transform[5] + item.height).toBeLessThanOrEqual(
            height - (syntaxSettings.margins.top * 72) / 25.4 + 2,
          );
        }
      }
    } finally {
      await result.destroy();
    }
  });
});
