import { parseMarkdown } from "./parse-markdown";
import { getDocumentStructure } from "./document-structure";

export function parseDocument(markdown: string) {
  const tree = parseMarkdown(markdown);
  return { tree, structure: getDocumentStructure(tree.children) };
}

export type ParsedDocument = ReturnType<typeof parseDocument>;
