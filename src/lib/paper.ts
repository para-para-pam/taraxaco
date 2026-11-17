import {
  getDocumentFontFamily,
  type DocumentStyles,
  type PageMargins,
  type PageOrientation,
  type PaperSize,
} from "@/lib/document-store";

export interface PaperDimensionsMm {
  widthMm: number;
  heightMm: number;
}

const PAPER_SIZE_MM: Record<
  PaperSize,
  { widthMm: number; heightMm: number }
> = {
  a4: { widthMm: 210, heightMm: 297 },
  letter: { widthMm: 216, heightMm: 279 },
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

export interface DocumentPageCssInput {
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  styles: DocumentStyles;
}

/**
 * Build `@page` and document typography CSS for the preview / print pipeline.
 * Headings 4–6 reuse the heading 3 size from style settings.
 */
export function buildDocumentPageCss(input: DocumentPageCssInput): string {
  const { paperSize, orientation, margins, styles } = input;
  const { widthMm, heightMm } = getPaperDimensionsMm(paperSize, orientation);
  const fontFamily = getDocumentFontFamily(styles.font);
  const h3Size = styles.heading3Size;

  // Scope under `.pagedjs_page_content`: Paged.js moves nodes out of the
  // original `.taraxaco-document` wrapper, so descendant selectors on that
  // class alone never match after pagination. Tailwind preflight also resets
  // heading sizes/weights to inherit, so these rules must win there.
  const root = ".pagedjs_page_content, .taraxaco-document";

  return `
@page {
  size: ${widthMm}mm ${heightMm}mm;
  margin: ${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm;
}

.pagedjs_page {
  background-color: ${styles.background};
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  outline: 1px solid color-mix(in oklab, #e17100 40%, transparent);
}

.pagedjs_pagebox,
.pagedjs_area {
  background-color: ${styles.background};
}

${root} {
  color: ${styles.foreground};
  font-family: ${fontFamily};
  font-size: ${styles.paragraphSize}px;
  line-height: 1.6;
}

.pagedjs_page_content h1,
.pagedjs_page_content h2,
.pagedjs_page_content h3,
.pagedjs_page_content h4,
.pagedjs_page_content h5,
.pagedjs_page_content h6,
.taraxaco-document h1,
.taraxaco-document h2,
.taraxaco-document h3,
.taraxaco-document h4,
.taraxaco-document h5,
.taraxaco-document h6 {
  break-after: avoid;
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.25;
  margin: 1em 0 0.4em;
}

.pagedjs_page_content h1,
.taraxaco-document h1 {
  font-size: ${styles.heading1Size}px;
  font-weight: 700;
  margin-top: 0;
  margin-bottom: 0.5em;
}

.pagedjs_page_content h2,
.taraxaco-document h2 {
  font-size: ${styles.heading2Size}px;
}

.pagedjs_page_content h3,
.pagedjs_page_content h4,
.pagedjs_page_content h5,
.pagedjs_page_content h6,
.taraxaco-document h3,
.taraxaco-document h4,
.taraxaco-document h5,
.taraxaco-document h6 {
  font-size: ${h3Size}px;
}

.pagedjs_page_content p,
.taraxaco-document p {
  margin: 0 0 0.75em;
}

.pagedjs_page_content ul,
.pagedjs_page_content ol,
.taraxaco-document ul,
.taraxaco-document ol {
  margin: 0 0 0.75em;
  padding-left: 1.5em;
}

.pagedjs_page_content blockquote,
.taraxaco-document blockquote {
  border-left: 3px solid color-mix(in oklab, currentColor 25%, transparent);
  margin: 0 0 0.75em;
  opacity: 0.9;
  padding-left: 1em;
}

.pagedjs_page_content pre,
.pagedjs_page_content figure,
.pagedjs_page_content img,
.taraxaco-document pre,
.taraxaco-document figure,
.taraxaco-document img {
  break-inside: avoid;
  max-width: 100%;
}

.pagedjs_page_content pre,
.taraxaco-document pre {
  background: color-mix(in oklab, currentColor 6%, transparent);
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875em;
  margin: 0 0 0.75em;
  overflow-x: auto;
  padding: 0.75em 1em;
  white-space: pre-wrap;
  word-break: break-word;
}

.pagedjs_page_content code,
.taraxaco-document code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875em;
}

.pagedjs_page_content pre code,
.taraxaco-document pre code {
  font-size: inherit;
}

.pagedjs_page_content table,
.taraxaco-document table {
  border-collapse: collapse;
  margin: 0 0 0.75em;
  width: 100%;
}

.pagedjs_page_content th,
.pagedjs_page_content td,
.taraxaco-document th,
.taraxaco-document td {
  border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
  padding: 0.35em 0.5em;
  text-align: left;
  vertical-align: top;
}

.pagedjs_page_content th,
.taraxaco-document th {
  font-weight: 600;
}

.pagedjs_page_content a,
.taraxaco-document a {
  color: inherit;
  text-decoration: underline;
}

.pagedjs_page_content img,
.taraxaco-document img {
  display: block;
  height: auto;
}

.pagedjs_page_content input[type="checkbox"],
.taraxaco-document input[type="checkbox"] {
  margin-right: 0.4em;
  vertical-align: middle;
}

.pagedjs_page_content .task-list-item,
.taraxaco-document .task-list-item {
  list-style: none;
}

.pagedjs_page_content ul.contains-task-list,
.taraxaco-document ul.contains-task-list {
  padding-left: 0.25em;
}
`.trim();
}
