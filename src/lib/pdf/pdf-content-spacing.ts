import type { Content } from "pdfmake/interfaces";
import type { RootContent, ListItem } from "mdast";
import {
  DOCUMENT_LINE_HEIGHT,
  HEADING_MARGIN_TOP_PX,
  HEADING_MARGIN_BOTTOM_PX,
  type HeadingLevel,
} from "@/lib/document/document-metrics";
import type { RenderContext } from "./pdf-render-context";
import { pxToPt } from "./pdf-units";

export function asRecord(content: Content): Record<string, unknown> | null {
  if (typeof content === "object" && content !== null && !Array.isArray(content)) {
    return content as unknown as Record<string, unknown>;
  }
  return null;
}

/** The first blank line separates Markdown blocks; each additional one adds a line. */
export function withBlankLineSpacing(
  content: Content,
  previous: RootContent | ListItem | undefined,
  node: RootContent | ListItem,
  ctx: RenderContext,
  inList = false,
): Content {
  const extraLines = extraBlankLines(previous, node);
  if (extraLines === 0) return content;
  const record = asRecord(content);
  if (!record) return content;

  const { margin, headingLevel } = contentMargin(record, node);
  margin[1] += extraLines * pxToPt(ctx.paragraphSizePx * DOCUMENT_LINE_HEIGHT);
  // Explicit line spacing in a list takes precedence over its loose-paragraph
  // trailing gap, preserving the existing source-whitespace spacing contract.
  if (inList && !headingLevel) margin[3] = 0;
  return { ...record, margin } as Content;
}

function contentMargin(record: Record<string, unknown>, node: RootContent | ListItem) {
  let margin: [number, number, number, number] = [0, 0, 0, 0];
  const headingLevel =
    node.type === "heading"
      ? (`h${node.depth}` as HeadingLevel)
      : typeof record.style === "string" && Object.hasOwn(HEADING_MARGIN_TOP_PX, record.style)
        ? (record.style as HeadingLevel)
        : null;
  if (headingLevel) {
    // An explicit margin replaces the entire named style margin in pdfmake.
    margin = [
      0,
      pxToPt(HEADING_MARGIN_TOP_PX[headingLevel]),
      0,
      pxToPt(HEADING_MARGIN_BOTTOM_PX[headingLevel]),
    ];
  } else if (typeof record.margin === "number") {
    margin = [record.margin, record.margin, record.margin, record.margin];
  } else if (Array.isArray(record.margin)) {
    const existing = record.margin;
    const at = (index: number): number =>
      typeof existing[index] === "number" ? existing[index] : 0;
    margin = existing.length === 2 ? [at(0), at(1), at(0), at(1)] : [at(0), at(1), at(2), at(3)];
  }

  return { margin, headingLevel };
}

function extraBlankLines(
  previous: RootContent | ListItem | undefined,
  node: RootContent | ListItem,
) {
  const previousEnd = previous?.position?.end.line;
  const nextStart = node.position?.start.line;
  return previousEnd == null || nextStart == null ? 0 : Math.max(0, nextStart - previousEnd - 2);
}
