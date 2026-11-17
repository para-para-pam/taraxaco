import type { Root } from "mdast";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";

const parser = unified().use(remarkParse).use(remarkGfm);

/** Parse Markdown, including GitHub extensions, into an mdast tree. */
export function parseMarkdown(source: string): Root {
  return parser.parse(source);
}
