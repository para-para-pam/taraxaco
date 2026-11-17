import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Options as SanitizeSchema } from "rehype-sanitize";

/** GitHub-style schema restricted to safe URL protocols. */
const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: ["http", "https", "mailto"],
    src: ["http", "https"],
  },
  attributes: {
    ...defaultSchema.attributes,
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      "alt",
      "title",
      "width",
      "height",
    ],
    a: [...(defaultSchema.attributes?.a ?? []), "title"],
  },
};

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize, sanitizeSchema)
  .use(rehypeStringify);

/**
 * Parse Markdown (including GFM) into sanitized HTML.
 * Safe to call from workers or outside React.
 */
export async function markdownToHtml(source: string): Promise<string> {
  const file = await processor.process(source);
  return String(file);
}
