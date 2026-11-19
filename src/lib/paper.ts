import type { PageOrientation, PaperSize } from "@/lib/document-store";

export interface PaperDimensionsMm {
  widthMm: number;
  heightMm: number;
}

const PAPER_SIZE_MM: Record<
  PaperSize,
  { widthMm: number; heightMm: number }
> = {
  // Match pdfmake's built-in page sizes (pt → mm) so content width agrees.
  a4: { widthMm: 210, heightMm: 297 },
  letter: { widthMm: 215.9, heightMm: 279.4 },
};

/** CSS pixels per millimetre at the standard 96 DPI screen density. */
export const CSS_PX_PER_MM = 96 / 25.4;

export function getPaperDimensionsMm(
  paperSize: PaperSize,
  orientation: PageOrientation,
): PaperDimensionsMm {
  const base = PAPER_SIZE_MM[paperSize];
  if (orientation === "landscape") {
    return { widthMm: base.heightMm, heightMm: base.widthMm };
  }
  return { widthMm: base.widthMm, heightMm: base.heightMm };
}

export function getPaperDimensionsPx(
  paperSize: PaperSize,
  orientation: PageOrientation,
): { widthPx: number; heightPx: number } {
  const { widthMm, heightMm } = getPaperDimensionsMm(paperSize, orientation);
  return {
    widthPx: widthMm * CSS_PX_PER_MM,
    heightPx: heightMm * CSS_PX_PER_MM,
  };
}
