export type PreviewBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string };

const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;

/**
 * Lightweight Markdown splitter for the prototype preview.
 * Renders headings and paragraphs as plain text — not a full Markdown engine.
 */
export function markdownToPreviewBlocks(source: string): PreviewBlock[] {
  const blocks: PreviewBlock[] = [];
  const paragraphs = source.replace(/\r\n/g, "\n").split(/\n{2,}/);

  for (const chunk of paragraphs) {
    const trimmed = chunk.trim();
    if (!trimmed) {
      continue;
    }

    const lines = trimmed.split("\n");
    const firstLine = lines[0] ?? "";
    const headingMatch = firstLine.match(HEADING_PATTERN);

    if (headingMatch && lines.length === 1) {
      const rawLevel = headingMatch[1].length;
      const level = (rawLevel <= 3 ? rawLevel : 3) as 1 | 2 | 3;
      const text = headingMatch[2].trim();
      if (text) {
        blocks.push({ type: "heading", level, text });
      }
      continue;
    }

    blocks.push({
      type: "paragraph",
      text: lines.map((line) => line.trim()).join(" "),
    });
  }

  return blocks;
}
