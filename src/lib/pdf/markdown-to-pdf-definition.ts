import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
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
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/lib/document-types";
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
} from "@/lib/document-metrics";
import { IMAGE_PLACEHOLDER_DATA_URL } from "@/lib/image-placeholder";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";
import { getPaperDimensionsMm, normalizePageMargins } from "@/lib/paper";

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
}

export async function markdownToPdfDefinition(
  input: PdfDefinitionInput,
): Promise<TDocumentDefinitions> {
  const tree = parseMarkdown(input.markdown);
  const { headingIds, headingDestinations } = createHeadingDestinations(tree.children);
  const { widthMm } = getPaperDimensionsMm(input.paperSize, input.orientation);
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
    definitions: new Map(
      tree.children
        .filter((node): node is Definition => node.type === "definition")
        .map((definition) => [definition.identifier, definition]),
    ),
    headingIds,
    headingDestinations,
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

  return {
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
  };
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
): Content {
  const previousEnd = previous?.position?.end.line;
  const nextStart = node.position?.start.line;
  if (previousEnd == null || nextStart == null) return content;
  const extraLines = Math.max(0, nextStart - previousEnd - 2);
  if (extraLines === 0) return content;
  const record = asRecord(content);
  if (!record) return content;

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
  margin[1] += extraLines * pxToPt(ctx.paragraphSizePx * DOCUMENT_LINE_HEIGHT);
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
  const marker = listMarker(node, list, index);
  const parts: Content[] = [];
  let marked = false;
  let previous: RootContent | undefined;
  for (const child of node.children) {
    const rendered =
      child.type === "list"
        ? await listToContent(child, ctx, true)
        : await blockToContent(child, ctx, true);
    const previousNode = previous;
    previous = child;
    if (rendered == null) {
      continue;
    }
    const blocks = Array.isArray(rendered) ? rendered : [rendered];
    if (blocks.length > 0) {
      blocks[0] = withBlankLineSpacing(blocks[0]!, previousNode, child, ctx);
    }
    for (const block of blocks) {
      if (!marked) {
        parts.push(prependMarker(block, marker));
        marked = true;
      } else {
        parts.push(block);
      }
    }
  }
  if (!marked) {
    parts.unshift({ text: marker });
  }
  if (parts.length === 1) {
    const record = asRecord(parts[0]!);
    if (record) {
      return record as unknown as Content;
    }
  }
  return { stack: parts };
}

function listMarker(node: ListItem, list: List, index: number): string {
  if (node.checked === true) {
    return "☑ ";
  }
  if (node.checked === false) {
    return "☐ ";
  }
  if (list.ordered) {
    return `${(list.start ?? 1) + index}. `;
  }
  return "• ";
}

function prependMarker(content: Content, marker: string): Content {
  if (typeof content === "string") {
    return marker + content;
  }
  const record = asRecord(content);
  if (!record) {
    return { text: [marker, content] };
  }
  if (typeof record.text === "string") {
    return { ...record, text: marker + record.text } as Content;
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
            ? await tableCellToContent(cell, rowIndex === 0, ctx)
            : ({ text: "" } satisfies Content);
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
): Promise<Content> {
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
    case "link":
      return linkToContent(node.url, node.children, marks, ctx);
    case "linkReference":
      return linkReferenceToContent(node, marks, ctx);
    case "image":
      return imageToContent();
    case "break":
      return "\n";
    case "html":
      return null;
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return phrasingToContent(node.children as PhrasingContent[], marks, ctx);
      }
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
  if (
    !marks.bold &&
    !marks.italics &&
    !marks.decoration &&
    !marks.font &&
    !marks.fontSize &&
    !marks.lineHeight &&
    !marks.link &&
    !marks.linkToDestination &&
    !marks.color
  ) {
    return value;
  }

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

function createHeadingDestinations(nodes: RootContent[]) {
  const headingIds = new WeakMap<Heading, string>();
  const headingDestinations = new Map<string, string>();
  const slugCounts = new Map<string, number>();

  function visit(children: RootContent[]) {
    for (const node of children) {
      if (node.type === "heading") {
        const base = headingSlug(node);
        const count = slugCounts.get(base) ?? 0;
        slugCounts.set(base, count + 1);
        const slug = count === 0 ? base : `${base}-${count}`;
        const destination = `heading-${slug}`;
        headingIds.set(node, destination);
        headingDestinations.set(slug, destination);
      }
      if ("children" in node && Array.isArray(node.children)) {
        visit(node.children as RootContent[]);
      }
    }
  }

  visit(nodes);
  return { headingIds, headingDestinations };
}

function headingSlug(node: Heading): string {
  const text = phrasingText(node.children);
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_ -]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return slug || "section";
}

function phrasingText(nodes: PhrasingContent[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text" || node.type === "inlineCode") return node.value;
      if (node.type === "image") return node.alt ?? "";
      if (node.type === "break") return " ";
      return "children" in node && Array.isArray(node.children)
        ? phrasingText(node.children as PhrasingContent[])
        : "";
    })
    .join("");
}

function headingDestination(url: string, destinations: Map<string, string>): string | null {
  if (!url.startsWith("#") || url.startsWith("#//")) return null;
  try {
    const slug = decodeURIComponent(url.slice(1))
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_ -]/gu, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
    return destinations.get(slug) ?? null;
  } catch {
    return null;
  }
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
