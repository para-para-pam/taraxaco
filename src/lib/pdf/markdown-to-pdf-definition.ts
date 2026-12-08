import type { TDocumentDefinitions } from "pdfmake/interfaces";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import {
  HEADING_MARGIN_BOTTOM_PX,
  HEADING_MARGIN_TOP_PX,
  mixHex,
  pdfLineHeight,
  type HeadingLevel,
} from "@/lib/document/document-metrics";
import { parseDocument, type ParsedDocument } from "@/lib/markdown/parsed-document";
import { getPaperDimensionsMm, normalizePageMargins } from "@/lib/document/paper";
import type { RenderContext } from "./pdf-render-context";
import { PDF_FONT, mmToPt, pxToPt } from "./pdf-units";
import { blocksToContent } from "./pdf-block-content";
import { preparePdfAssets } from "./pdf-assets";

export interface PdfDefinitionInput {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
}

export async function markdownToPdfDefinition(
  input: PdfDefinitionInput,
  document = parseDocument(input.markdown),
): Promise<TDocumentDefinitions> {
  const { tree, structure } = document;
  const { footnotes } = structure;
  const { widthMm, heightMm } = getPaperDimensionsMm(input.paperSize, input.orientation);
  const margins = normalizePageMargins(input.paperSize, input.orientation, input.margins);
  const ctx = createRenderContext(input, document, margins);
  ctx.embeddedImages = await preparePdfAssets(
    [...tree.children, ...[...footnotes.values()].flatMap((note) => note.definition.children)],
    ctx,
  );
  const content = blocksToContent(tree.children, ctx, false);
  const definition = createBaseDefinition(input, margins, ctx, content);
  if (footnotes.size === 0) return definition;
  const notes = [...footnotes.values()].map((note) => ({
    number: note.number,
    content: blocksToContent(note.definition.children, ctx, false),
  }));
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

function createRenderContext(
  input: PdfDefinitionInput,
  document: ParsedDocument,
  margins: PageMargins,
): RenderContext {
  const { widthMm, heightMm } = getPaperDimensionsMm(input.paperSize, input.orientation);
  return {
    foreground: input.styles.foreground,
    paragraphSizePx: input.styles.paragraphSize,
    contentWidthPt: mmToPt(widthMm - margins.left - margins.right),
    contentHeightPt: mmToPt(heightMm - margins.top - margins.bottom),
    embeddedImages: new Map(),
    ruleColor: mixHex(input.styles.background, input.styles.foreground, 0.28),
    quoteBorderColor: mixHex(input.styles.background, input.styles.foreground, 0.4),
    codeBackground: mixHex(input.styles.background, input.styles.foreground, 0.06),
    tableBorderColor: mixHex(input.styles.background, input.styles.foreground, 0.22),
    lineHeight: pdfLineHeight(input.styles.font),
    ...document.structure,
  };
}

function createBaseDefinition(
  input: PdfDefinitionInput,
  margins: PageMargins,
  ctx: RenderContext,
  content: TDocumentDefinitions["content"],
): TDocumentDefinitions {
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
      fontSize: pxToPt(input.styles.paragraphSize),
      lineHeight: ctx.lineHeight,
      color: input.styles.foreground,
    },
    background: createPageBackground(input.styles.background),
    styles: createHeadingStyles(input.styles),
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
}

function createHeadingStyles(styles: DocumentStyles): TDocumentDefinitions["styles"] {
  const heading3Size = pxToPt(styles.heading3Size);

  return {
    h1: {
      fontSize: pxToPt(styles.heading1Size),
      bold: true,
      margin: headingMargin("h1"),
    },
    h2: {
      fontSize: pxToPt(styles.heading2Size),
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
  };
}

function headingMargin(level: HeadingLevel) {
  return [0, pxToPt(HEADING_MARGIN_TOP_PX[level]), 0, pxToPt(HEADING_MARGIN_BOTTOM_PX[level])] as [
    number,
    number,
    number,
    number,
  ];
}

function createPageBackground(color: string): TDocumentDefinitions["background"] {
  return (_currentPage, pageSize) => ({
    canvas: [
      {
        type: "rect",
        x: 0,
        y: 0,
        w: pageSize.width,
        h: pageSize.height,
        color: color,
      },
    ],
  });
}
