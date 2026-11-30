import { boxLayout, codeToContent, tableToContent } from "./pdf-box-content";
import type { Content, ContentText } from "pdfmake/interfaces";
import type { Blockquote, Heading, List, ListItem, Paragraph, RootContent } from "mdast";
import {
  BLOCKQUOTE_BORDER_PX,
  BLOCKQUOTE_PADDING_PX,
  LIST_INDENT_PX,
  PARAGRAPH_GAP_PX,
  RULE_THICKNESS_PX,
  type HeadingLevel,
} from "@/lib/document/document-metrics";
import type { RenderContext } from "./pdf-render-context";
import { pxToPt } from "./pdf-units";
import { phrasingToContent } from "./pdf-inline-content";
import { asRecord, withBlankLineSpacing } from "./pdf-content-spacing";
import { loadSymbolFont, SYMBOL_FONT } from "./pdf-symbol-font";

export async function blocksToContent(
  nodes: RootContent[],
  ctx: RenderContext,
  tight: boolean,
): Promise<Content[]> {
  const content: Content[] = [];
  let previous: RootContent | undefined;
  for (const node of nodes) {
    const rendered = await blockToContent(node, ctx, tight);
    const previousNode = previous;
    previous = node;
    if (rendered == null) {
      continue;
    }
    const blocks = Array.isArray(rendered) ? rendered : [rendered];
    if (blocks.length > 0) {
      blocks[0] = withBlankLineSpacing(blocks[0]!, previousNode, node, ctx);
    }
    content.push(...blocks);
  }
  return content;
}

async function blockToContent(
  node: RootContent,
  ctx: RenderContext,
  tight: boolean,
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "heading":
      return headingToContent(node, ctx);
    case "paragraph":
      return paragraphToContent(node, ctx, tight);
    case "blockquote":
      return blockquoteToContent(node, ctx);
    case "list":
      return listToContent(node, ctx, false);
    default:
      return leafBlockToContent(node, ctx, tight);
  }
}

async function leafBlockToContent(
  node: RootContent,
  ctx: RenderContext,
  tight: boolean,
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "code":
      return codeToContent(node, ctx);
    case "table":
      return tableToContent(node, ctx);
    case "thematicBreak":
      return {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: ctx.contentWidthPt,
            y2: 0,
            lineWidth: pxToPt(RULE_THICKNESS_PX),
            lineColor: ctx.ruleColor,
          },
        ],
        margin: [0, 0, 0, pxToPt(PARAGRAPH_GAP_PX)],
      };
    case "html":
    case "footnoteDefinition":
      return null;
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return blocksToContent(node.children as RootContent[], ctx, tight);
      }
      return null;
  }
}

async function headingToContent(node: Heading, ctx: RenderContext): Promise<Content> {
  const style = `h${node.depth}` as HeadingLevel;
  return {
    text: await phrasingToContent(node.children, {}, ctx),
    style,
    headlineLevel: node.depth,
    id: ctx.headingIds.get(node),
  } as Content;
}

async function paragraphToContent(
  node: Paragraph,
  ctx: RenderContext,
  tight: boolean,
): Promise<Content> {
  const parts = await phrasingToContent(node.children, {}, ctx);
  const gap = tight ? 0 : pxToPt(PARAGRAPH_GAP_PX);
  const onlyImage = parts.length === 1 && isImageBlock(parts[0]);
  const onlyImageRecord = onlyImage ? asRecord(parts[0]!) : null;
  if (onlyImageRecord) {
    return { ...onlyImageRecord, margin: [0, 0, 0, gap] } as Content;
  }
  if (parts.some((part) => isImageBlock(part))) {
    return { stack: parts, margin: [0, 0, 0, gap] };
  }
  return {
    text: parts,
    margin: [0, 0, 0, gap],
  };
}

function isImageBlock(part: Content | undefined): boolean {
  if (!part) {
    return false;
  }
  const record = asRecord(part);
  return record !== null && typeof record.image === "string";
}

async function blockquoteToContent(node: Blockquote, ctx: RenderContext): Promise<Content> {
  const inner = await blocksToContent(node.children, ctx, true);
  return {
    table: {
      widths: [pxToPt(BLOCKQUOTE_BORDER_PX), "*"],
      body: [
        [
          { text: "", fillColor: ctx.quoteBorderColor },
          {
            stack: inner,
            italics: true,
            margin: [pxToPt(BLOCKQUOTE_PADDING_PX), 0, 0, 0],
          },
        ],
      ],
    },
    layout: boxLayout(null, 0, 0, null),
    margin: [0, 0, 0, pxToPt(PARAGRAPH_GAP_PX)],
  };
}

async function listToContent(node: List, ctx: RenderContext, nested: boolean): Promise<Content> {
  const items = await Promise.all(
    node.children.map(async (item, index) =>
      withBlankLineSpacing(
        await listItemToContent(item, node, index, ctx),
        node.children[index - 1],
        item,
        ctx,
        true,
      ),
    ),
  );
  return {
    stack: items,
    margin: [pxToPt(LIST_INDENT_PX), 0, 0, nested ? 0 : pxToPt(PARAGRAPH_GAP_PX)],
  };
}

async function listItemToContent(
  node: ListItem,
  list: List,
  index: number,
  ctx: RenderContext,
): Promise<Content> {
  if (node.checked !== null && node.checked !== undefined) await loadSymbolFont();
  const marker = listMarker(node, list, index);
  const parts = await listItemBlocks(node, list, ctx);
  if (parts.length === 0) return { text: marker };
  parts[0] = prependMarker(parts[0]!, marker);
  if (parts.length === 1) {
    const record = asRecord(parts[0]!);
    if (record) return record as unknown as Content;
  }
  return { stack: parts };
}

async function listItemBlocks(node: ListItem, list: List, ctx: RenderContext): Promise<Content[]> {
  const parts: Content[] = [];
  let previous: RootContent | undefined;
  for (const child of node.children) {
    const rendered =
      child.type === "list"
        ? await listToContent(child, ctx, true)
        : await blockToContent(child, ctx, !list.spread && !node.spread);
    const previousNode = previous;
    previous = child;
    if (rendered == null) {
      continue;
    }
    const blocks = Array.isArray(rendered) ? rendered : [rendered];
    if (blocks.length > 0) {
      blocks[0] = withBlankLineSpacing(blocks[0]!, previousNode, child, ctx, true);
    }
    parts.push(...blocks);
  }

  return parts;
}

function listMarker(node: ListItem, list: List, index: number): string | ContentText {
  if (node.checked === true) {
    return { text: "☑ ", font: SYMBOL_FONT };
  }
  if (node.checked === false) {
    return { text: "☐ ", font: SYMBOL_FONT };
  }
  if (list.ordered) {
    return `${(list.start ?? 1) + index}. `;
  }
  return "• ";
}

function prependMarker(content: Content, marker: string | ContentText): Content {
  if (typeof content === "string") {
    return typeof marker === "string" ? marker + content : { text: [marker, content] };
  }
  const record = asRecord(content);
  if (!record) {
    return { text: [marker, content] };
  }
  if (typeof record.text === "string") {
    return {
      ...record,
      text: typeof marker === "string" ? marker + record.text : [marker, record.text],
    } as Content;
  }
  if (Array.isArray(record.text)) {
    return { ...record, text: [marker, ...record.text] } as Content;
  }
  return { stack: [{ text: marker }, content] };
}
