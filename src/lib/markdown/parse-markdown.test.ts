import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./parse-markdown";

describe("parseMarkdown", () => {
  it("returns a GFM tree with headings, lists, and tables", () => {
    const tree = parseMarkdown(`# Title

- item

| A | B |
| --- | --- |
| 1 | 2 |
`);

    expect(tree.type).toBe("root");
    expect(tree.children.map((node) => node.type)).toEqual([
      "heading",
      "list",
      "table",
    ]);
    const heading = tree.children[0];
    expect(heading?.type).toBe("heading");
    if (heading?.type === "heading") {
      expect(heading.depth).toBe(1);
    }
  });
});
