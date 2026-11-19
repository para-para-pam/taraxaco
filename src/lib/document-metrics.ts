import type { DocumentFont } from "@/lib/document-store";

/** CSS line box as a multiple of font size. pdfmake scales its font box to match. */
export const DOCUMENT_LINE_HEIGHT = 1.45;

/**
 * pdfmake line box at factor 1 is (hhea ascender − descender) / unitsPerEm.
 * Measured from the font files embedded in the PDF.
 */
export const FONT_LINE_BOX_RATIO: Record<DocumentFont, number> = {
  serif: (1825 - -443) / 2048,
  sans: (1900 - -500) / 2048,
  mono: (1705 - -615) / 2048,
};

export const PARAGRAPH_GAP_PX = 12;
export const LIST_INDENT_PX = 22;
export const BLOCKQUOTE_BORDER_PX = 3;
export const BLOCKQUOTE_PADDING_PX = 12;
export const CODE_PADDING_X_PX = 10;
export const CODE_PADDING_Y_PX = 8;
export const CODE_FONT_SCALE = 0.875;
export const TABLE_CELL_PADDING_X_PX = 8;
export const TABLE_CELL_PADDING_Y_PX = 6;
export const RULE_THICKNESS_PX = 1;
export const IMAGE_PLACEHOLDER_WIDTH_PX = 320;
export const IMAGE_PLACEHOLDER_HEIGHT_PX = 180;

export const HEADING_MARGIN_TOP_PX = {
  h1: 0,
  h2: 18,
  h3: 14,
  h4: 14,
  h5: 10,
  h6: 10,
} as const;

export const HEADING_MARGIN_BOTTOM_PX = {
  h1: 8,
  h2: 6,
  h3: 4,
  h4: 4,
  h5: 4,
  h6: 4,
} as const;

export type HeadingLevel = keyof typeof HEADING_MARGIN_TOP_PX;

/** pdfmake multiplies the font's own line box. This factor matches DOCUMENT_LINE_HEIGHT. */
export function pdfLineHeight(font: DocumentFont): number {
  return DOCUMENT_LINE_HEIGHT / FONT_LINE_BOX_RATIO[font];
}

export function mixHex(
  background: string,
  foreground: string,
  foregroundWeight: number,
): string {
  const bg = parseHex(background);
  const fg = parseHex(foreground);
  const weight = clamp01(foregroundWeight);
  const channel = (from: number, to: number) =>
    Math.round(from * (1 - weight) + to * weight);
  return (
    "#" +
    toByte(channel(bg.r, fg.r)) +
    toByte(channel(bg.g, fg.g)) +
    toByte(channel(bg.b, fg.b))
  );
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

function parseHex(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.trim().replace(/^#/, "");
  const expanded =
    normalized.length === 3
      ? normalized
          .split("")
          .map((char) => char + char)
          .join("")
      : normalized;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: Number.parseInt(expanded.slice(0, 2), 16),
    g: Number.parseInt(expanded.slice(2, 4), 16),
    b: Number.parseInt(expanded.slice(4, 6), 16),
  };
}

function toByte(value: number): string {
  return value.toString(16).padStart(2, "0");
}
