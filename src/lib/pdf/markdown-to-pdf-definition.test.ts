import { appConfig } from "@/config/app-config";
import { describe, expect, it } from "vitest";
import pdfMake from "pdfmake/build/pdfmake";
import vfs from "pdfmake/build/vfs_fonts";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { TDocumentDefinitions } from "pdfmake/interfaces";

import { markdownToPdfDefinition, mmToPt, pxToPt } from "./markdown-to-pdf-definition";

const settings = {
  paperSize: "a4" as const,
  orientation: "portrait" as const,
  margins: appConfig.document.defaults.margins,
  styles: appConfig.document.defaults.styles,
};

interface PdfMakeStream {
  _pdfMakePages: Array<{
    items: Array<{
      type: string;
      item: { inlines: Array<{ text: string }> };
    }>;
  }>;
  resume(): void;
}

function remapFontsToRoboto(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(remapFontsToRoboto);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        key === "font" ? "Roboto" : remapFontsToRoboto(child),
      ]),
    );
  }
  return value;
}

async function renderPdfText(markdown: string): Promise<string[]> {
  pdfMake.addVirtualFileSystem(vfs);
  const definition = await markdownToPdfDefinition({ ...settings, markdown });
  const pdfDefinition = remapFontsToRoboto({
    ...definition,
    defaultStyle: { ...definition.defaultStyle, font: "Roboto" },
  }) as TDocumentDefinitions;
  const stream = (await pdfMake.createPdf(pdfDefinition).getStream()) as unknown as PdfMakeStream;
  const lines = stream._pdfMakePages.flatMap((page) =>
    page.items
      .filter((item) => item.type === "line")
      .flatMap((item) => item.item.inlines.map((inline) => inline.text)),
  );
  stream.resume();
  return lines;
}

async function renderPdfPages(markdown: string) {
  pdfMake.addVirtualFileSystem(vfs);
  const definition = await markdownToPdfDefinition({ ...settings, markdown });
  const pdfDefinition = remapFontsToRoboto({
    ...definition,
    defaultStyle: { ...definition.defaultStyle, font: "Roboto" },
  }) as TDocumentDefinitions;
  const blob = await pdfMake.createPdf(pdfDefinition).getBlob();
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const pdf = await task.promise;
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const page = await pdf.getPage(index + 1);
      const content = await page.getTextContent();
      return content.items.flatMap((item) => ("str" in item ? [item.str] : []));
    }),
  );
  return { pages, pdf, destroy: () => task.destroy() };
}

function expectLinesInOrder(renderedLines: string[], sourceLines: string[]) {
  const renderedText = renderedLines.join("");
  let nextIndex = 0;
  for (const line of sourceLines) {
    const lineIndex = renderedText.indexOf(line, nextIndex);
    expect(
      lineIndex,
      `Expected PDF text to contain ${line} in source order`,
    ).toBeGreaterThanOrEqual(0);
    nextIndex = lineIndex + line.length;
  }
}

describe("markdownToPdfDefinition", () => {
  it("generates a PDF when explicit heading suffixes collide with duplicate headings", async () => {
    const { pdf, destroy } = await renderPdfPages("# Foo\n\n# Foo\n\n# Foo-1\n\n[jump](#foo-1-1)");
    try {
      expect((await pdf.getDestinations()).has("heading-foo-1-1")).toBe(true);
      const annotations = await (await pdf.getPage(1)).getAnnotations();
      expect(annotations.some((annotation) => annotation.dest === "heading-foo-1-1")).toBe(true);
    } finally {
      await destroy();
    }
  });

  it.each([
    "[Example][ref]\n\n> [ref]: https://example.com/first",
    "[Example][ref]\n\n- [ref]: https://example.com/first",
    "[Example][ref]\n\n[ref]: https://example.com/first\n\n[ref]: https://example.com/second",
  ])("resolves the first reference definition anywhere in the document: %s", async (markdown) => {
    const definition = await markdownToPdfDefinition({ ...settings, markdown });
    expect(definition.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: expect.arrayContaining([
            expect.objectContaining({ text: "Example", link: "https://example.com/first" }),
          ]),
        }),
      ]),
    );
  });

  it("renders reference images with the same local placeholder as direct images", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "![Alt][image]\n\n[image]: https://example.com/image.png",
    });
    expect(definition.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ image: expect.stringMatching(/^data:image\/png;base64,/) }),
      ]),
    );
  });

  it.each([
    ["[Example][ref]", "ref"],
    ["[Example][]", "example"],
    ["[Example]", "example"],
  ])("resolves %s using its reference definition", async (link, identifier) => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: `${link}\n\n[${identifier}]: https://example.com/reference`,
    });

    expect(definition.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: expect.arrayContaining([
            expect.objectContaining({ text: "Example", link: "https://example.com/reference" }),
          ]),
        }),
      ]),
    );
  });

  it("creates PDF destinations for headings and resolves internal fragments", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "[Jump](#Getting%20Started)\n\n# Getting Started\n\n# Getting Started",
    });

    expect(definition.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "heading-getting-started" }),
        expect.objectContaining({ id: "heading-getting-started-1" }),
        expect.objectContaining({
          text: expect.arrayContaining([
            expect.objectContaining({
              text: "Jump",
              linkToDestination: "heading-getting-started",
            }),
          ]),
        }),
      ]),
    );
  });

  it("keeps every line in the generated PDF when a code block spans pages", async () => {
    const sourceLines = Array.from(
      { length: 150 },
      (_, index) => `generated-pdf-line-${String(index).padStart(3, "0")}`,
    );
    const markdown = "```text\n" + sourceLines.join("\n") + "\n```";
    const { pages, destroy } = await renderPdfPages(markdown);
    const text = pages.flat().join(" ");

    expect(pages.length).toBeGreaterThan(1);
    let previousIndex = -1;
    for (const line of sourceLines) {
      const index = text.indexOf(line);
      expect(index, `Expected generated PDF to contain ${line}`).toBeGreaterThan(previousIndex);
      previousIndex = index;
    }
    await destroy();
  });

  it("writes external and internal reference links into PDF annotations", async () => {
    const { pdf, destroy } = await renderPdfPages(
      "[external][ref] and [section][]\n\n# Section\n\n[ref]: https://example.com/reference\n[section]: #section",
    );
    const annotations = await Promise.all(
      Array.from({ length: pdf.numPages }, async (_, index) =>
        (await (await pdf.getPage(index + 1)).getAnnotations()).filter(
          (annotation) => annotation.subtype === "Link",
        ),
      ),
    );
    const links = annotations.flat();

    expect(links.some((annotation) => annotation.url === "https://example.com/reference")).toBe(
      true,
    );
    expect(links.some((annotation) => annotation.dest === "heading-section")).toBe(true);
    await destroy();
  });

  it("keeps every line from a code block that spans pages", async () => {
    const sourceLines = Array.from(
      { length: 150 },
      (_, index) => `code-line-${String(index).padStart(3, "0")}-end`,
    );
    const markdown = `\`\`\`text\n${sourceLines.join("\n")}\n\`\`\``;

    const renderedLines = await renderPdfText(markdown);

    expectLinesInOrder(renderedLines, sourceLines);
  });

  it("keeps every line from a list item that spans pages", async () => {
    const sourceLines = Array.from(
      { length: 150 },
      (_, index) => `list-line-${String(index).padStart(3, "0")}-end`,
    );
    const markdown = `- ${sourceLines.join("  \n  ")}`;

    const renderedLines = await renderPdfText(markdown);

    expectLinesInOrder(renderedLines, sourceLines);
  });

  it.each([
    ["First\n\nSecond", 0],
    ["First\n\n\nSecond", 17.4],
    ["First\n\n\n\nSecond", 34.8],
    ["First\r\n \t\r\n \r\nSecond", 17.4],
  ])("preserves additional blank lines in %j", async (markdown, extraSpace) => {
    const definition = await markdownToPdfDefinition({ ...settings, markdown });
    expect(definition.content).toMatchObject([
      { text: ["First"], margin: [0, 0, 0, 9] },
      { text: ["Second"], margin: [0, expect.closeTo(extraSpace), 0, 9] },
    ]);
  });

  it("scales extra blank lines with the paragraph font size", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      styles: { ...appConfig.document.defaults.styles, paragraphSize: 20 },
      markdown: "First\n\n\nSecond",
    });
    expect(definition.content).toMatchObject([{}, { margin: [0, 21.75, 0, 9] }]);
  });

  it("does not treat ignored HTML content as blank lines", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "First\n\n<script>\n\n\nalert('unsafe')\n</script>\n\nSecond",
    });
    expect(definition.content).toMatchObject([
      { text: ["First"] },
      { text: ["Second"], margin: [0, 0, 0, 9] },
    ]);
  });

  it("preserves heading margins in spaced list items", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "- # First\n\n\n- ## Second",
    });
    expect(definition.content).toMatchObject([
      {
        stack: [{ style: "h1" }, { style: "h2", margin: [0, expect.closeTo(30.9), 0, 4.5] }],
      },
    ]);
  });

  it("keeps heading typography when extra blank lines precede a heading", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "First\n\n\n## Heading",
    });
    expect(definition.content).toMatchObject([
      {},
      { text: ["Heading"], style: "h2", margin: [0, expect.closeTo(30.9), 0, 4.5] },
    ]);
  });

  it("preserves extra blank lines inside a blockquote", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "> First\n>\n>\n> Second",
    });
    expect(definition.content).toMatchObject([
      {
        table: {
          body: [
            [
              {},
              {
                stack: [
                  { text: ["First"] },
                  { text: ["Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
                ],
              },
            ],
          ],
        },
      },
    ]);
  });

  it("preserves extra blank lines between list items", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "- First\n\n\n- Second",
    });
    expect(definition.content).toMatchObject([
      {
        stack: [
          { text: ["• ", "First"] },
          { text: ["• ", "Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
        ],
      },
    ]);
  });

  it("preserves extra blank lines between paragraphs within one list item", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "- First\n\n\n  Second",
    });
    expect(definition.content).toMatchObject([
      {
        stack: [
          {
            stack: [
              { text: ["• ", "First"] },
              { text: ["Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
            ],
          },
        ],
      },
    ]);
  });

  it("keeps code blank lines in the code and ignores document edge whitespace", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "\n\n```txt\na\n\n\nb\n```\n\nEnd\n\n\n",
    });
    expect(definition.content).toMatchObject([
      { table: { body: [[{ text: "a\n\n\nb" }]] }, margin: [0, 0, 0, 9] },
      { text: ["End"], margin: [0, 0, 0, 9] },
    ]);
  });

  it("maps headings, bold text, lists, tables, and safe links", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: `# Title

A **bold** word and a [good](https://example.com) link.

- item

| A | B |
| --- | --- |
| 1 | 2 |

- [x] done
- [ ] todo
`,
    });

    expect(definition.pageSize).toBe("A4");
    expect(definition.pageOrientation).toBe("portrait");
    expect(definition.pageMargins).toEqual([mmToPt(20), mmToPt(20), mmToPt(20), mmToPt(20)]);
    expect(definition.defaultStyle).toMatchObject({
      font: "LiberationSerif",
      fontSize: pxToPt(16),
      color: "#000000",
    });

    const serialized = JSON.stringify(definition.content);
    expect(serialized).toContain("Title");
    expect(serialized).toContain('"style":"h1"');
    expect(serialized).toContain('"bold":true');
    expect(serialized).toContain("https://example.com");
    expect(serialized).toContain("item");
    expect(serialized).toContain('"table"');
    expect(serialized).toContain("☑");
    expect(serialized).toContain("☐");
    expect(definition.styles).toMatchObject({
      h1: { fontSize: pxToPt(32) },
      h2: { fontSize: pxToPt(24) },
      h6: { fontSize: pxToPt(18) },
    });
  });

  it("drops javascript links and keeps the visible text", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "[bad](javascript:alert(1))",
    });

    const serialized = JSON.stringify(definition.content);
    expect(serialized).toContain("bad");
    expect(serialized).not.toContain("javascript:");
    expect(serialized).not.toContain('"link"');
  });

  it("uses letter landscape and the sans font when selected", async () => {
    const definition = await markdownToPdfDefinition({
      markdown: "Hello",
      paperSize: "letter",
      orientation: "landscape",
      margins: { top: 10, right: 12, bottom: 14, left: 16 },
      styles: { ...appConfig.document.defaults.styles, font: "sans" },
    });

    expect(definition.pageSize).toBe("LETTER");
    expect(definition.pageOrientation).toBe("landscape");
    expect(definition.pageMargins).toEqual([mmToPt(16), mmToPt(10), mmToPt(12), mmToPt(14)]);
    expect(definition.defaultStyle).toMatchObject({ font: "Roboto" });
  });

  it("embeds a fixed placeholder instead of fetching images", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "![Alt](https://example.com/a.png)\n\n---",
    });

    const serialized = JSON.stringify(definition.content);
    expect(serialized).toContain("data:image/png;base64,");
    expect(serialized).not.toContain("https://example.com/a.png");
    expect(serialized).toContain(`"width":${pxToPt(320)}`);
    expect(serialized).toContain(`"height":${pxToPt(180)}`);
    expect(serialized).toContain(`"x2":${mmToPt(210 - 40)}`);
  });

  it("underlines links in the document color", async () => {
    const definition = await markdownToPdfDefinition({
      ...settings,
      markdown: "[good](https://example.com)",
    });

    const serialized = JSON.stringify(definition.content);
    expect(serialized).toContain('"decoration":"underline"');
    expect(serialized).toContain('"color":"#000000"');
    expect(serialized).toContain("https://example.com");
  });
});
