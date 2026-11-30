import { appConfig } from "@/config/app-config";
import { describe, expect, it } from "vitest";
import { settings } from "@/testing/pdf-definition-harness";
import { markdownToPdfDefinition } from "./markdown-to-pdf-definition";
import { mmToPt, pxToPt } from "./pdf-units";

describe("markdownToPdfDefinition", () => {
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
