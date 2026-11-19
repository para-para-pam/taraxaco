import { describe, expect, it } from "vitest";
import {
  DEFAULT_MARGINS,
  DEFAULT_STYLES,
} from "@/lib/document-store";
import {
  markdownToPdfDefinition,
  mmToPt,
  pxToPt,
} from "./markdown-to-pdf-definition";

const settings = {
  paperSize: "a4" as const,
  orientation: "portrait" as const,
  margins: DEFAULT_MARGINS,
  styles: DEFAULT_STYLES,
};

describe("markdownToPdfDefinition", () => {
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
    expect(definition.pageMargins).toEqual([
      mmToPt(20),
      mmToPt(20),
      mmToPt(20),
      mmToPt(20),
    ]);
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
      styles: { ...DEFAULT_STYLES, font: "sans" },
    });

    expect(definition.pageSize).toBe("LETTER");
    expect(definition.pageOrientation).toBe("landscape");
    expect(definition.pageMargins).toEqual([
      mmToPt(16),
      mmToPt(10),
      mmToPt(12),
      mmToPt(14),
    ]);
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
