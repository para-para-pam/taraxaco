import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type {
  Blockquote,
  Code,
  Heading,
  Image,
  Link,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  RootContent,
  Table,
  TableCell,
} from "mdast";
import type {
  DocumentStyles,
  PageMargins,
  PageOrientation,
  PaperSize,
} from "@/lib/document-store";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";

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
  font?: string;
  link?: string;
}

export async function markdownToPdfDefinition(
  input: PdfDefinitionInput,
): Promise<TDocumentDefinitions> {
  const tree = parseMarkdown(input.markdown);
  const content = await blocksToContent(tree.children);
  const paragraphSize = pxToPt(input.styles.paragraphSize);
  const heading3Size = pxToPt(input.styles.heading3Size);

  return {
    pageSize: input.paperSize === "letter" ? "LETTER" : "A4",
    pageOrientation: input.orientation,
    pageMargins: [
      mmToPt(input.margins.left),
      mmToPt(input.margins.top),
      mmToPt(input.margins.right),
      mmToPt(input.margins.bottom),
    ],
    defaultStyle: {
      font: PDF_FONT[input.styles.font],
      fontSize: paragraphSize,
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
        margin: [0, 0, 0, pxToPt(8)],
      },
      h2: {
        fontSize: pxToPt(input.styles.heading2Size),
        bold: true,
        margin: [0, pxToPt(12), 0, pxToPt(6)],
      },
      h3: {
        fontSize: heading3Size,
        bold: true,
        margin: [0, pxToPt(10), 0, pxToPt(4)],
      },
      h4: {
        fontSize: heading3Size,
        bold: true,
        margin: [0, pxToPt(10), 0, pxToPt(4)],
      },
      h5: {
        fontSize: heading3Size,
        bold: true,
        margin: [0, pxToPt(8), 0, pxToPt(4)],
      },
      h6: {
        fontSize: heading3Size,
        bold: true,
        margin: [0, pxToPt(8), 0, pxToPt(4)],
      },
    },
    content,
  };
}

async function blocksToContent(nodes: RootContent[]): Promise<Content[]> {
  const content: Content[] = [];
  for (const node of nodes) {
    const rendered = await blockToContent(node);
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

async function blockToContent(
  node: RootContent,
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "heading":
      return headingToContent(node);
    case "paragraph":
      return paragraphToContent(node);
    case "blockquote":
      return blockquoteToContent(node);
    case "list":
      return listToContent(node);
    case "code":
      return codeToContent(node);
    case "table":
      return tableToContent(node);
    case "thematicBreak":
      return {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: 515,
            y2: 0,
            lineWidth: 0.5,
            lineColor: "#cccccc",
          },
        ],
        margin: [0, 8, 0, 8],
      };
    case "html":
      return null;
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return blocksToContent(node.children as RootContent[]);
      }
      return null;
  }
}

async function headingToContent(node: Heading): Promise<Content> {
  const style = `h${node.depth}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  return {
    text: await phrasingToContent(node.children, {}),
    style,
  };
}

async function paragraphToContent(node: Paragraph): Promise<Content> {
  const parts = await phrasingToContent(node.children, {});
  const hasImage = parts.some(
    (part) => typeof part === "object" && part !== null && "image" in part,
  );
  if (hasImage) {
    return { stack: parts, margin: [0, 0, 0, 8] };
  }
  return {
    text: parts,
    margin: [0, 0, 0, 8],
  };
}

async function blockquoteToContent(node: Blockquote): Promise<Content> {
  return {
    stack: await blocksToContent(node.children),
    italics: true,
    margin: [12, 0, 0, 8],
  };
}

async function listToContent(node: List): Promise<Content> {
  const items = await Promise.all(node.children.map((item) => listItemToContent(item)));
  return node.ordered
    ? { ol: items, margin: [0, 0, 0, 8] }
    : { ul: items, margin: [0, 0, 0, 8] };
}

async function listItemToContent(node: ListItem): Promise<Content> {
  const parts = await blocksToContent(node.children);
  if (node.checked == null) {
    return parts.length === 1 ? parts[0]! : { stack: parts };
  }

  const mark = node.checked ? "\u2611 " : "\u2610 ";
  return { stack: [{ text: mark }, ...parts] };
}

function codeToContent(node: Code): Content {
  return {
    text: node.value,
    font: PDF_FONT.mono,
    preserveLeadingSpaces: true,
    background: "#f4f4f4",
    margin: [0, 4, 0, 8],
  };
}

async function tableToContent(node: Table): Promise<Content> {
  const body = await Promise.all(
    node.children.map(async (row, rowIndex) =>
      Promise.all(
        row.children.map((cell) => tableCellToContent(cell, rowIndex === 0)),
      ),
    ),
  );
  const columnCount = node.children[0]?.children.length ?? 1;

  return {
    table: {
      headerRows: 1,
      widths: Array.from({ length: columnCount }, () => "*"),
      body,
    },
    margin: [0, 0, 0, 8],
  };
}

async function tableCellToContent(
  cell: TableCell,
  header: boolean,
): Promise<Content> {
  const text = await phrasingToContent(cell.children, header ? { bold: true } : {});
  return { text };
}

async function phrasingToContent(
  nodes: PhrasingContent[],
  marks: TextMarks,
): Promise<Content[]> {
  const content: Content[] = [];
  for (const node of nodes) {
    const rendered = await phrasingNodeToContent(node, marks);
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
): Promise<Content | Content[] | null> {
  switch (node.type) {
    case "text":
      return markedText(node.value, marks);
    case "emphasis":
      return phrasingToContent(node.children, { ...marks, italics: true });
    case "strong":
      return phrasingToContent(node.children, { ...marks, bold: true });
    case "delete":
      return phrasingToContent(node.children, {
        ...marks,
        decoration: "lineThrough",
      });
    case "inlineCode":
      return markedText(node.value, { ...marks, font: PDF_FONT.mono });
    case "link":
      return linkToContent(node, marks);
    case "image":
      return imageToContent(node);
    case "break":
      return "\n";
    case "html":
      return null;
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return phrasingToContent(node.children as PhrasingContent[], marks);
      }
      return null;
  }
}

async function linkToContent(node: Link, marks: TextMarks): Promise<Content[]> {
  const link = safePdfUrl(node.url);
  return phrasingToContent(node.children, link ? { ...marks, link } : marks);
}

async function imageToContent(node: Image): Promise<Content> {
  const alt = node.alt ?? "";
  if (!isHttpUrl(node.url)) {
    return { text: alt };
  }

  try {
    const dataUrl = await fetchImageDataUrl(node.url);
    return {
      image: dataUrl,
      fit: [320, 320],
      margin: [0, 4, 0, 8],
    };
  } catch {
    return { text: alt || node.url };
  }
}

function markedText(value: string, marks: TextMarks): Content {
  if (
    !marks.bold &&
    !marks.italics &&
    !marks.decoration &&
    !marks.font &&
    !marks.link
  ) {
    return value;
  }

  return {
    text: value,
    bold: marks.bold,
    italics: marks.italics,
    decoration: marks.decoration,
    font: marks.font,
    link: marks.link,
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

function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function fetchImageDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load image ${url}`);
  }
  const blob = await response.blob();
  const buffer = await blob.arrayBuffer();
  const type = blob.type || "image/png";
  return `data:${type};base64,${arrayBufferToBase64(buffer)}`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}
