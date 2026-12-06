import type { Content, ContentText } from "pdfmake/interfaces";
import type { Code, Table, TableCell } from "mdast";
import {
  CODE_FONT_SCALE,
  CODE_PADDING_X_PX,
  CODE_PADDING_Y_PX,
  PARAGRAPH_GAP_PX,
  RULE_THICKNESS_PX,
  TABLE_CELL_PADDING_X_PX,
  TABLE_CELL_PADDING_Y_PX,
  pdfLineHeight,
} from "@/lib/document/document-metrics";
import { PDF_FONT, pxToPt } from "./pdf-units";
import type { RenderContext } from "./pdf-render-context";
import { phrasingToContent } from "./pdf-inline-content";

export function codeToContent(node: Code, ctx: RenderContext): Content {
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

export function tableToContent(node: Table, ctx: RenderContext): Content {
  const columnCount = node.children[0]?.children.length ?? 1;
  const body = node.children.map((row, rowIndex) => {
    const cells = row.children.slice(0, columnCount);
    return Array.from({ length: columnCount }, (_, cellIndex) => {
      const cell = cells[cellIndex];
      return cell
        ? {
            ...tableCellToContent(cell, rowIndex === 0, ctx),
            alignment: node.align?.[cellIndex] ?? "left",
          }
        : ({ text: "", alignment: node.align?.[cellIndex] ?? "left" } satisfies Content);
    });
  });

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

function tableCellToContent(cell: TableCell, header: boolean, ctx: RenderContext): ContentText {
  const text = phrasingToContent(cell.children, header ? { bold: true } : {}, ctx);
  return { text };
}

export function boxLayout(
  fill: string | null,
  padXPx: number,
  padYPx: number,
  lineColor: string | null,
) {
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
