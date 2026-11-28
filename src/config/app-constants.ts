import type {
  DocumentStyles,
  PageMargins,
  PageOrientation,
  PaperSize,
} from "../lib/document-types.ts";

/** Static application settings, safe to import from build tooling. */
export const appConstants = Object.freeze({
  document: Object.freeze({
    defaults: Object.freeze({
      paperSize: "a4" satisfies PaperSize,
      orientation: "portrait" satisfies PageOrientation,
      startH2OnNewPage: false,
      margins: Object.freeze({ top: 20, right: 20, bottom: 20, left: 20 } satisfies PageMargins),
      styles: Object.freeze({
        background: "#ffffff",
        foreground: "#000000",
        font: "serif",
        heading1Size: 32,
        heading2Size: 24,
        heading3Size: 18,
        paragraphSize: 16,
      } satisfies DocumentStyles),
    }),
  }),
  preview: Object.freeze({ initialZoomMode: "fit" as const }),
  workspace: Object.freeze({
    desktopMediaQuery: "(min-width: 64rem)",
    initialLayout: Object.freeze({ "markdown-panel": 50, "preview-panel": 50 }),
    markdownMinWidthPx: 256,
    previewMinWidthPx: 384,
    mobileDrawerSnapPoints: Object.freeze([0.65, 0.92]),
    mobileDrawerDefaultSnapPoint: 0.65,
  }),
  storage: Object.freeze({
    document: "taraxaco-document",
    preferences: "taraxaco-preferences",
    theme: "taraxaco-theme",
  }),
});
