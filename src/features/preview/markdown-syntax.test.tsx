import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { demoSentinels, syntaxCases } from "@/test/markdown-syntax-cases";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

const normalize = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

describe("Markdown syntax / accessible preview", () => {
  it.each(syntaxCases)("$id $name", ({ markdown, want }) => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Preview must not fetch remote resources"));
    try {
      const { container } = render(<AccessibleDocumentPreview markdown={markdown} />);
      const article = screen.getByRole("article", { name: "Accessible document preview" });
      const text = article.textContent ?? "";
      switch (want.kind) {
        case "heading":
          expect(
            screen.getByRole("heading", { level: want.level, name: want.text }),
          ).toBeInTheDocument();
          break;
        case "paragraphs":
          expect(
            [...article.querySelectorAll(":scope > p")].map((node) => node.textContent),
          ).toEqual(want.texts);
          break;
        case "breaks":
          expect(article.querySelectorAll("p")).toHaveLength(1);
          expect(article.querySelectorAll("br")).toHaveLength(want.count);
          expect(text.replace(/\s/g, "")).toBe(want.text.replace(/\s/g, ""));
          break;
        case "rules":
          expect(screen.getAllByRole("separator")).toHaveLength(want.count);
          break;
        case "quote":
          expect(article.querySelectorAll("blockquote")).toHaveLength(want.depth);
          expect(article.querySelector("blockquote blockquote")).toHaveTextContent(want.text);
          break;
        case "mark": {
          const selector = {
            em: "em",
            strong: "strong",
            both: "em strong, strong em",
            del: "del",
            code: "code",
          }[want.mark];
          expect([...article.querySelectorAll(selector)].map((node) => node.textContent)).toEqual(
            want.texts,
          );
          break;
        }
        case "literal":
          expect(text).toBe(want.text);
          expect(article.querySelectorAll("em,strong,code,a")).toHaveLength(0);
          break;
        case "list": {
          const list = article.querySelector(want.ordered ? "ol" : "ul");
          expect(list).not.toBeNull();
          if (want.ordered) expect(list).toHaveAttribute("start", String(want.start));
          expect([...list!.children].map((node) => node.textContent)).toEqual(want.texts);
          if (want.loose) expect(list!.querySelectorAll(":scope > li > p")).toHaveLength(2);
          break;
        }
        case "nestedList":
          expect(article.querySelector("ul > li > ol > li > ul > li")).toHaveTextContent("Deep");
          expect(screen.getAllByRole("list")).toHaveLength(3);
          break;
        case "continuation": {
          const items = screen.getAllByRole("listitem");
          expect(items).toHaveLength(1);
          expect([...items[0]!.querySelectorAll("p")].map((node) => node.textContent)).toEqual([
            "First",
            "Continuation",
          ]);
          break;
        }
        case "tasks":
          expect(screen.getAllByRole("listitem").map((node) => node.textContent)).toEqual([
            "Checked: Done",
            "Checked: Also done",
            "Unchecked: Open",
          ]);
          break;
        case "codeBlock":
          expect(article.querySelector("pre > code")?.textContent).toBe(want.text);
          expect(article.querySelectorAll("strong")).toHaveLength(0);
          break;
        case "links":
          for (const link of want.links)
            expect(screen.getByRole("link", { name: link.text })).toHaveAttribute("href", link.url);
          expect(text).not.toContain("Title");
          break;
        case "destination": {
          const heading = screen.getByRole("heading", { name: want.heading });
          expect(heading.id).not.toBe("");
          expect(screen.getByRole("link", { name: "Jump" })).toHaveAttribute(
            "href",
            `#${heading.id}`,
          );
          break;
        }
        case "images":
          for (const label of want.labels)
            expect(screen.getByText(`Image: ${label}`)).toBeInTheDocument();
          expect(article.querySelectorAll("img")).toHaveLength(0);
          break;
        case "table": {
          const table = screen.getByRole("table");
          const rows = within(table).getAllByRole("row");
          expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual(
            want.rows,
          );
          expect(within(table).getAllByRole("columnheader")).toHaveLength(want.rows[0]!.length);
          for (const header of within(table).getAllByRole("columnheader"))
            expect(header).toHaveAttribute("scope", "col");
          if (want.align)
            for (const row of rows)
              [...row.children].forEach((cell, index) =>
                expect(cell).toHaveStyle({ textAlign: want.align![index] }),
              );
          if (markdown.includes("**Bold**"))
            expect(table.querySelector("td strong")).toHaveTextContent("Bold");
          break;
        }
        case "safe":
          for (const visible of want.visible) expect(text).toContain(visible);
          for (const absent of want.absent) expect(container.innerHTML).not.toContain(absent);
          expect(screen.queryAllByRole("link")).toHaveLength(0);
          expect(article.querySelectorAll("script,kbd,div")).toHaveLength(0);
          break;
        case "footnotes": {
          const references = screen
            .queryAllByRole("link")
            .filter((link) => /^\[?\d+\]?$/.test(link.textContent ?? ""));
          expect(references.map((link) => (link.textContent ?? "").replace(/[[\]]/g, ""))).toEqual(
            want.numbers,
          );
          for (const note of want.notes) expect(normalize(text)).toContain(note);
          const targets = references.map((reference) => {
            const href = reference.getAttribute("href");
            expect(href).toMatch(/^#.+/);
            const target = document.getElementById(href!.slice(1));
            expect(target).not.toBeNull();
            return target!;
          });
          expect(new Set(targets).size).toBe(want.notes.length);
          targets.forEach((target, index) => {
            expect(normalize(target.textContent)).toContain(
              want.notes[Number(want.numbers[index]) - 1]!,
            );
            expect(target).not.toHaveTextContent(/\bBack\b/);
            expect(target.querySelectorAll("a[href^='#']")).toHaveLength(0);
          });
          if (want.formatted) {
            expect(targets[0]!.querySelector("strong")).toHaveTextContent("bold");
            expect(within(targets[0]!).getByRole("link", { name: "Guide" })).toHaveAttribute(
              "href",
              "https://example.com/note",
            );
          }
          break;
        }
      }
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it("D01 demo exposes content from every section to assistive technology", () => {
    render(<AccessibleDocumentPreview markdown={readFileSync("docs/demo.md", "utf8")} />);
    const article = screen.getByRole("article", { name: "Accessible document preview" });
    const text = normalize(article.textContent);
    for (const sentinel of demoSentinels) expect(text, sentinel).toContain(sentinel);
    expect(screen.getByText("Image: Dandelion field")).toBeInTheDocument();
    expect(screen.getByText("Image: Reference image")).toBeInTheDocument();
    expect(text).not.toContain("A fenced-looking block that is actually an HTML block.");
  });
});
