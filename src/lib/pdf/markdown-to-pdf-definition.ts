import type { Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import type {
  Blockquote,
  Code,
  Definition,
  Heading,
  LinkReference,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  RootContent,
  Table,
  TableCell,
} from "mdast";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import {
  BLOCKQUOTE_BORDER_PX,
  BLOCKQUOTE_PADDING_PX,
  CODE_FONT_SCALE,
  CODE_PADDING_X_PX,
  CODE_PADDING_Y_PX,
  DOCUMENT_LINE_HEIGHT,
  HEADING_MARGIN_BOTTOM_PX,
  HEADING_MARGIN_TOP_PX,
  IMAGE_PLACEHOLDER_HEIGHT_PX,
  IMAGE_PLACEHOLDER_WIDTH_PX,
  LIST_INDENT_PX,
  PARAGRAPH_GAP_PX,
  RULE_THICKNESS_PX,
  TABLE_CELL_PADDING_X_PX,
  TABLE_CELL_PADDING_Y_PX,
  mixHex,
  pdfLineHeight,
  type HeadingLevel,
} from "@/lib/document/document-metrics";
import { IMAGE_PLACEHOLDER_DATA_URL } from "@/lib/document/image-placeholder";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";
import { getDocumentStructure, headingDestination } from "@/lib/markdown/document-structure";
import { getPaperDimensionsMm, normalizePageMargins } from "@/lib/document/paper";
import { loadSymbolFont, SYMBOL_FONT } from "./pdf-symbol-font";

export const PDF_FONT = {
  serif: "LiberationSerif",
  sans: "Roboto",
  mono: "LiberationMono",
} as const;

const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;
const CSS_PX_PER_INCH = 96;

export function pxToPt(px: number): number {
  return (px * PT_PER_INCH) / CSS_PX_PER_INCH;
}

export function mmToPt(mm: number): number {
  return (mm * PT_PER_INCH) / MM_PER_INCH;
}

export interface PdfDefinitionInput {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
}

interface TextMarks {
  bold?: boolean;
  italics?: boolean;
  decoration?: "underline" | "lineThrough";
  decorationThickness?: number;
  font?: string;
  fontSize?: number;
  lineHeight?: number;
  link?: string;
  linkToDestination?: string;
  color?: string;
}

interface RenderContext {
  foreground: string;
  paragraphSizePx: number;
  contentWidthPt: number;
  ruleColor: string;
  quoteBorderColor: string;
  codeBackground: string;
  tableBorderColor: string;
  lineHeight: number;
  definitions: Map<string, Definition>;
  headingIds: WeakMap<Heading, string>;
  headingDestinations: Map<string, string>;
  footnoteReferences: ReturnType<typeof getDocumentStructure>["footnoteReferences"];
}

export async function markdownToPdfDefinition(
  input: PdfDefinitionInput,
): Promise<TDocumentDefinitions> {
  const tree = parseMarkdown(input.markdown);
  const { definitions, headingIds, headingDestinations, footnotes, footnoteReferences } =
    getDocumentStructure(tree.children);
  const { widthMm, heightMm } = getPaperDimensionsMm(input.paperSize, input.orientation);
  const margins = normalizePageMargins(input.paperSize, input.orientation, input.margins);
  const ctx: RenderContext = {
    foreground: input.styles.foreground,
    paragraphSizePx: input.styles.paragraphSize,
    contentWidthPt: mmToPt(widthMm - margins.left - margins.right),
    ruleColor: mixHex(input.styles.background, input.styles.foreground, 0.28),
    quoteBorderColor: mixHex(input.styles.background, input.styles.foreground, 0.4),
    codeBackground: mixHex(input.styles.background, input.styles.foreground, 0.06),
    tableBorderColor: mixHex(input.styles.background, input.styles.foreground, 0.22),
    lineHeight: pdfLineHeight(input.styles.font),
    definitions,
    headingIds,
    headingDestinations,
    footnoteReferences,
  };
  const content = await blocksToContent(tree.children, ctx, false);
  const paragraphSize = pxToPt(input.styles.paragraphSize);
  const heading3Size = pxToPt(input.styles.heading3Size);
  const headingMargin = (level: HeadingLevel) =>
    [0, pxToPt(HEADING_MARGIN_TOP_PX[level]), 0, pxToPt(HEADING_MARGIN_BOTTOM_PX[level])] as [
      number,
      number,
      number,
      number,
    ];

  const definition: TDocumentDefinitions = {
    pageSize: input.paperSize === "letter" ? "LETTER" : "A4",
    pageOrientation: input.orientation,
    pageMargins: [
      mmToPt(margins.left),
      mmToPt(margins.top),
      mmToPt(margins.right),
      mmToPt(margins.bottom),
    ],
    defaultStyle: {
      font: PDF_FONT[input.styles.font],
      fontSize: paragraphSize,
      lineHeight: ctx.lineHeight,
      color: input.styles.foreground,
    },
    background: (_currentPage, pageSize) => ({
      canvas: [
        {
          type: "rect",
          x: 0,
          y: 0,
          w: pageSize.width,
          h: pageSize.height,
          color: input.styles.background,
        },
      ],
    }),
    styles: {
      h1: {
        fontSize: pxToPt(input.styles.heading1Size),
        bold: true,
        margin: headingMargin("h1"),
      },
      h2: {
        fontSize: pxToPt(input.styles.heading2Size),
        bold: true,
        margin: headingMargin("h2"),
      },
      h3: {
        fontSize: heading3Size,
        bold: true,
        margin: headingMargin("h3"),
      },
      h4: {
        fontSize: heading3Size,
        bold: true,
        margin: headingMargin("h4"),
      },
      h5: {
        fontSize: heading3Size,
        bold: true,
        margin: headingMargin("h5"),
      },
      h6: {
        fontSize: heading3Size,
        bold: true,
        margin: headingMargin("h6"),
      },
    },
    content,
    pageBreakBefore: input.startH2OnNewPage
      ? (node, container) =>
          node.headlineLevel === 2 &&
          container.getPreviousNodesOnPage().some(
            (previous) =>
              // pdfmake includes page backgrounds and structural wrappers in this
              // query. Only preceding Markdown content should trigger a new page.
              previous.text !== undefined ||
              previous.table !== undefined ||
              previous.image !== undefined ||
              previous.canvas?.some((shape) => shape.type === "line"),
          )
      : undefined,
  };
  if (footnotes.size === 0) return definition;
  const notes = await Promise.all(
    [...footnotes.values()].map(async (note) => ({
      number: note.number,
      content: await blocksToContent(note.definition.children, ctx, false),
    })),
  );
  const { composeFootnotes } = await import("./pdf-footnotes");
  return composeFootnotes(definition, notes, {
    width: mmToPt(widthMm),
    height: mmToPt(heightMm),
    left: mmToPt(margins.left),
    right: mmToPt(margins.right),
    top: mmToPt(margins.top),
    bottom: mmToPt(margins.bottom),
  });
}

async function blocksToContent(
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

function asRecord(content: Content): Record<string, unknown> | null {
  if (typeof content === "object" && content !== null && !Array.isArray(content)) {
    return content as unknown as Record<string, unknown>;
  }
  return null;
}

/** The first blank line separates Markdown blocks; each additional one adds a line. */
function withBlankLineSpacing(
  content: Content,
  previous: RootContent | ListItem | undefined,
  node: RootContent | ListItem,
  ctx: RenderContext,
  inList = false,
): Content {
  const previousEnd = previous?.position?.end.line;
  const nextStart = node.position?.start.line;
  if (previousEnd == null || nextStart == null) return content;
  const extraLines = Math.max(0, nextStart - previousEnd - 2);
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

function codeToContent(node: Code, ctx: RenderContext): Content {
  return {
    table: {
      widths: ["*"],
      body: [
        [
          {
            text: node.value,
            font: PDF_FONT.mono,
            fontSize: pxToPt(ctx.paragraphSizePx * CODE_FONT_SCALE),
            lineHeight: pdfLineHeight("mono"),
            color: ctx.foreground,
            preserveLeadingSpaces: true,
          },
        ],
      ],
    },
    layout: boxLayout(ctx.codeBackground, CODE_PADDING_X_PX, CODE_PADDING_Y_PX, null),
    margin: [0, 0, 0, pxToPt(PARAGRAPH_GAP_PX)],
  };
}

async function tableToContent(node: Table, ctx: RenderContext): Promise<Content> {
  const columnCount = node.children[0]?.children.length ?? 1;
  const body = await Promise.all(
    node.children.map(async (row, rowIndex) => {
      const cells = row.children.slice(0, columnCount);
      return Promise.all(
        Array.from({ length: columnCount }, async (_, cellIndex) => {
          const cell = cells[cellIndex];
          return cell
            ? {
                ...(await tableCellToContent(cell, rowIndex === 0, ctx)),
                alignment: node.align?.[cellIndex] ?? "left",
              }
            : ({ text: "", alignment: node.align?.[cellIndex] ?? "left" } satisfies Content);
        }),
      );
    }),
  );

  return {
    table: {
      headerRows: 1,
      widths: Array.from({ length: columnCount }, () => "*"),
      body,
    },
    layout: boxLayout(null, TABLE_CELL_PADDING_X_PX, TABLE_CELL_PADDING_Y_PX, ctx.tableBorderColor),
    margin: [0, 0, 0, pxToPt(PARAGRAPH_GAP_PX)],
  };
}

async function tableCellToContent(
  cell: TableCell,
  header: boolean,
  ctx: RenderContext,
): Promise<ContentText> {
  const text = await phrasingToContent(cell.children, header ? { bold: true } : {}, ctx);
  return { text };
}

function boxLayout(fill: string | null, padXPx: number, padYPx: number, lineColor: string | null) {
  const padX = pxToPt(padXPx);
  const padY = pxToPt(padYPx);
  const stroke = lineColor ? pxToPt(RULE_THICKNESS_PX) : 0;
  return {
    hLineWidth: () => stroke,
    vLineWidth: () => stroke,
    hLineColor: () => lineColor ?? "#000000",
    vLineColor: () => lineColor ?? "#000000",
    paddingLeft: () => padX,
    paddingRight: () => padX,
    paddingTop: () => padY,
    paddingBottom: () => padY,
    fillColor: () => fill,
  };
}

async function phrasingToContent(
  nodes: PhrasingContent[],
  marks: TextMarks,
  ctx: RenderContext,
): Promise<Content[]> {
  const content: Content[] = [];
  for (const node of nodes) {
    const rendered = await phrasingNodeToContent(node, marks, ctx);
    if (rendered == null) {
      continue;
    }
    if (Array.isArray(rendered)) {
      content.push(...rendered);
    } else {
      content.push(rendered);
    }
  }
  return content;
}

async function phrasingNodeToContent(
  node: PhrasingContent,
  marks: TextMarks,
  ctx: RenderContext,
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "text":
      return markedText(node.value, marks);
    case "emphasis":
      return phrasingToContent(node.children, { ...marks, italics: true }, ctx);
    case "strong":
      return phrasingToContent(node.children, { ...marks, bold: true }, ctx);
    case "delete":
      return phrasingToContent(node.children, { ...marks, decoration: "lineThrough" }, ctx);
    case "inlineCode":
      return markedText(node.value, {
        ...marks,
        font: PDF_FONT.mono,
        fontSize: pxToPt(ctx.paragraphSizePx * CODE_FONT_SCALE),
        lineHeight: pdfLineHeight("mono"),
      });
    default:
      return referenceNodeToContent(node, marks, ctx);
  }
}

async function referenceNodeToContent(
  node: PhrasingContent,
  marks: TextMarks,
  ctx: RenderContext,
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "link":
      return linkToContent(node.url, node.children, marks, ctx);
    case "linkReference":
      return linkReferenceToContent(node, marks, ctx);
    case "image":
    case "imageReference":
      return imageToContent();
    case "break":
      return "\n";
    case "footnoteReference": {
      const reference = ctx.footnoteReferences.get(node);
      if (!reference) return null;
      return {
        text: String(reference.note.number),
        linkToDestination: `footnote-target-${reference.note.number}-${reference.occurrence}`,
        sup: true,
        color: ctx.foreground,
      };
    }
    case "html":
      return null;
    default:
      return null;
  }
}

async function linkReferenceToContent(
  node: LinkReference,
  marks: TextMarks,
  ctx: RenderContext,
): Promise<Content[]> {
  const definition = ctx.definitions.get(node.identifier);
  return definition
    ? linkToContent(definition.url, node.children, marks, ctx)
    : phrasingToContent(node.children, marks, ctx);
}

async function linkToContent(
  url: string,
  children: PhrasingContent[],
  marks: TextMarks,
  ctx: RenderContext,
): Promise<Content[]> {
  const destination = headingDestination(url, ctx.headingDestinations);
  const link = url.startsWith("#") ? null : safePdfUrl(url);
  const resolvedLink = destination || link;
  const linkMarks = destination ? { linkToDestination: destination } : link ? { link } : {};
  return phrasingToContent(
    children,
    resolvedLink
      ? {
          ...marks,
          ...linkMarks,
          color: ctx.foreground,
          decoration: marks.decoration ?? "underline",
          decorationThickness: pxToPt(RULE_THICKNESS_PX),
        }
      : marks,
    ctx,
  );
}

function imageToContent(): Content {
  return {
    image: IMAGE_PLACEHOLDER_DATA_URL,
    width: pxToPt(IMAGE_PLACEHOLDER_WIDTH_PX),
    height: pxToPt(IMAGE_PLACEHOLDER_HEIGHT_PX),
  };
}

function markedText(value: string, marks: TextMarks): Content {
  const activeMarks = [
    marks.bold,
    marks.italics,
    marks.decoration,
    marks.font,
    marks.fontSize,
    marks.lineHeight,
    marks.link,
    marks.linkToDestination,
    marks.color,
  ];
  if (!activeMarks.some(Boolean)) return value;

  return {
    text: value,
    bold: marks.bold,
    italics: marks.italics,
    decoration: marks.decoration,
    decorationThickness: marks.decorationThickness,
    font: marks.font,
    fontSize: marks.fontSize,
    lineHeight: marks.lineHeight,
    link: marks.link,
    linkToDestination: marks.linkToDestination,
    color: marks.color,
  };
}

export function safePdfUrl(url: string): string | null {
  if (url.startsWith("#") && !url.startsWith("#//")) {
    return url;
  }

  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    ) {
      return url;
    }
  } catch {
    return null;
  }

  return null;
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
