import { expect, it } from "vitest";
import { parseMarkdown } from "./parse-markdown";
import { getDocumentStructure } from "./document-structure";

it("preserves heading and footnote node identity when sent through a worker message", () => {
  const tree = parseMarkdown("# Meadow\n\nBody[^n].\n\n[^n]: Note");
  const result = structuredClone({ tree, structure: getDocumentStructure(tree.children) });
  const heading = result.tree.children[0];
  const paragraph = result.tree.children[1];
  if (heading.type !== "heading" || paragraph.type !== "paragraph")
    throw new Error("Invalid fixture");
  expect(result.structure.headingIds.get(heading)).toBe("heading-meadow");
  const reference = paragraph.children[1];
  if (reference.type !== "footnoteReference") throw new Error("Invalid fixture");
  expect(result.structure.footnoteReferences.get(reference)?.note.number).toBe(1);
  expect(result.structure.footnotes.get("n")?.definition.children[0].type).toBe("paragraph");
});
