import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { syntaxCases, demoSentinels } from "@/test/markdown-syntax-cases";
import {
  normalizeText,
  openSyntaxPdf,
  pdfText,
  record,
  records,
  syntaxSettings,
} from "@/test/pdf-syntax-harness";
import { markdownToPdfDefinition } from "./markdown-to-pdf-definition";

describe("Markdown syntax / PDF definition", () => {
  it.each(syntaxCases)("$id $name", async ({ markdown, want }) => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Syntax rendering must not fetch remote resources"));
    try {
      const definition = await markdownToPdfDefinition({ ...syntaxSettings, markdown });
      const nodes = records(definition.content);
      const text = pdfText(definition.content);
      const content = Array.isArray(definition.content) ? definition.content : [definition.content];
      switch (want.kind) {
        case "heading":
          expect(nodes).toEqual(
            expect.arrayContaining([expect.objectContaining({ style: `h${want.level}` })]),
          );
          expect(text).toBe(want.text);
          break;
        case "paragraphs":
          expect(content.map(pdfText)).toEqual(want.texts);
          break;
        case "breaks":
          expect(content).toHaveLength(1);
          expect(normalizeText(text)).toBe(want.text);
          // Hard breaks are explicit text-array members; soft breaks remain text.
          expect(
            nodes
              .flatMap((node) => (Array.isArray(node.text) ? node.text : []))
              .filter((part) => part === "\n"),
          ).toHaveLength(want.count);
          break;
        case "rules":
          expect(nodes.filter((node) => node.type === "line")).toHaveLength(want.count);
          break;
        case "quote":
          expect(
            nodes.filter((node) => node.italics === true && Array.isArray(node.stack)),
          ).toHaveLength(want.depth);
          expect(text).toContain(want.text);
          break;
        case "mark": {
          const marks = {
            em: { italics: true },
            strong: { bold: true },
            both: { bold: true, italics: true },
            del: { decoration: "lineThrough" },
            code: { font: "LiberationMono" },
          };
          for (const expected of want.texts)
            expect(nodes).toEqual(
              expect.arrayContaining([
                expect.objectContaining({ text: expected, ...marks[want.mark] }),
              ]),
            );
          break;
        }
        case "literal":
          expect(text).toBe(want.text);
          expect(nodes.every((node) => !node.link && !node.bold && !node.italics)).toBe(true);
          break;
        case "list": {
          const items = record(content[0])?.stack;
          expect(Array.isArray(items)).toBe(true);
          const entries = Array.isArray(items) ? items : [];
          expect(entries.map(pdfText)).toEqual(
            want.texts.map(
              (value, index) => `${want.ordered ? `${want.start + index}.` : "•"} ${value}`,
            ),
          );
          if (want.loose) {
            expect(
              entries.every((entry) => {
                const margin = record(entry)?.margin;
                return Array.isArray(margin) && Number(margin[3]) > 0;
              }),
              "loose list paragraphs need a positive paragraph gap",
            ).toBe(true);
          }
          break;
        }
        case "nestedList":
          expect(text).toContain("• Outer1. Inner• Deep");
          expect(
            nodes.filter(
              (node) =>
                Array.isArray(node.stack) &&
                Array.isArray(node.margin) &&
                Number(node.margin[0]) > 0,
            ),
          ).toHaveLength(3);
          break;
        case "continuation": {
          const paragraphs = nodes.filter((node) => Array.isArray(node.text));
          expect(paragraphs.map(pdfText)).toEqual(["• First", "Continuation"]);
          expect(record(content[0])?.stack).toHaveLength(1);
          break;
        }
        case "tasks":
          expect(text).toBe("☑ Done☑ Also done☐ Open");
          break;
        case "codeBlock":
          expect(nodes).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                text: want.text,
                font: "LiberationMono",
                preserveLeadingSpaces: true,
              }),
            ]),
          );
          expect(nodes.some((node) => node.bold === true)).toBe(false);
          break;
        case "links":
          for (const link of want.links)
            expect(nodes).toEqual(
              expect.arrayContaining([
                expect.objectContaining({ text: link.text, link: link.url }),
              ]),
            );
          expect(text).not.toContain("Title");
          break;
        case "destination": {
          const heading = nodes.find(
            (node) => node.style === "h1" && pdfText(node) === want.heading,
          );
          expect(heading?.id).toBeTruthy();
          expect(nodes.find((node) => node.text === "Jump")?.linkToDestination).toBe(heading?.id);
          break;
        }
        case "images": {
          const images = nodes.filter((node) => typeof node.image === "string");
          expect(images).toHaveLength(want.labels.length);
          for (const image of images) {
            expect(image.image).toMatch(/^data:image\//);
            expect(Number(image.width)).toBeGreaterThan(0);
            expect(Number(image.height)).toBeGreaterThan(0);
          }
          break;
        }
        case "table": {
          const table = nodes
            .map((node) => record(node.table))
            .find((node) => node?.headerRows === 1);
          expect(table).toBeDefined();
          const rows: unknown[][] = Array.isArray(table?.body) ? table.body : [];
          expect(rows.map((row) => row.map(pdfText))).toEqual(want.rows);
          for (const cell of rows[0] ?? [])
            expect(records(cell).some((node) => node.bold === true)).toBe(true);
          if (want.align)
            for (const row of rows)
              expect(row.map((cell) => record(cell)?.alignment ?? "left")).toEqual(want.align);
          if (markdown.includes("**Bold**"))
            expect(nodes).toEqual(
              expect.arrayContaining([expect.objectContaining({ text: "Bold", bold: true })]),
            );
          break;
        }
        case "safe":
          for (const visible of want.visible) expect(text).toContain(visible);
          for (const absent of want.absent)
            expect(JSON.stringify(definition.content)).not.toContain(absent);
          expect(nodes.filter((node) => node.link)).toHaveLength(0);
          break;
        case "footnotes": {
          const references = nodes.filter(
            (node) => node.linkToDestination && /^\[?\d+\]?$/.test(pdfText(node)),
          );
          expect(references.map((node) => pdfText(node).replace(/[[\]]/g, ""))).toEqual(
            want.numbers,
          );
          // Footer/pagination logic may place notes outside the main content.
          // Check their observable PDF output rather than prescribing storage.
          const result = await openSyntaxPdf(markdown);
          try {
            const output = result.pages
              .map((page) => page.text)
              .join(" ")
              .replace(/\s+([.,])/g, "$1");
            let previous = -1;
            for (const note of want.notes) {
              expect(output.split(note)).toHaveLength(2);
              const index = output.indexOf(note);
              expect(index).toBeGreaterThan(previous);
              previous = index;
            }
            const annotations = result.pages.flatMap((page) => page.annotations);
            expect(output).not.toMatch(/\bBack\b/);
            expect(annotations.filter((annotation) => annotation.dest)).toHaveLength(
              want.numbers.length,
            );
            if (want.formatted) {
              expect(
                annotations.some((annotation) => annotation.url === "https://example.com/note"),
              ).toBe(true);
              const page = result.pages.find((page) =>
                page.items.some((item) => item.str === "bold"),
              );
              const bold = page?.items.find((item) => item.str === "bold");
              expect(bold).toBeDefined();
              const font = record(page!.page.commonObjs.get(bold!.fontName));
              expect(font?.name).toMatch(/bold/i);
            }
          } finally {
            await result.destroy();
          }
          break;
        }
      }
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it("D01 demo contains output from every section", async () => {
    const markdown = readFileSync("docs/demo.md", "utf8");
    const definition = await markdownToPdfDefinition({ ...syntaxSettings, markdown });
    const text = normalizeText(pdfText(definition.content));
    for (const sentinel of demoSentinels) expect(text, sentinel).toContain(sentinel);
    expect(records(definition.content).filter((node) => node.image)).toHaveLength(2);
    expect(text).not.toContain("A fenced-looking block that is actually an HTML block.");
  });
});
