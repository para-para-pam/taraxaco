import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PaperSize = "a4" | "letter";
export type PageOrientation = "portrait" | "landscape";
export type DocumentFont = "serif" | "sans" | "mono";

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface DocumentStyles {
  background: string;
  foreground: string;
  font: DocumentFont;
  heading1Size: number;
  heading2Size: number;
  heading3Size: number;
  paragraphSize: number;
}

export interface DocumentState {
  hasDocument: boolean;
  fileName: string | null;
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  styles: DocumentStyles;
  openDocument: (markdown: string, fileName: string | null) => void;
  setMarkdown: (markdown: string) => void;
  newDocument: () => void;
  setPaperSize: (paperSize: PaperSize) => void;
  setOrientation: (orientation: PageOrientation) => void;
  setMargins: (margins: Partial<PageMargins>) => void;
  setStyles: (styles: Partial<DocumentStyles>) => void;
  resetPageSettings: () => void;
  resetStyles: () => void;
}

export const DEFAULT_PAPER_SIZE: PaperSize = "a4";
export const DEFAULT_ORIENTATION: PageOrientation = "portrait";

export const DEFAULT_MARGINS: PageMargins = {
  top: 20,
  right: 20,
  bottom: 20,
  left: 20,
};

export const DEFAULT_STYLES: DocumentStyles = {
  background: "#ffffff",
  foreground: "#000000",
  font: "serif",
  heading1Size: 32,
  heading2Size: 24,
  heading3Size: 18,
  paragraphSize: 16,
};

const EMPTY_MARKDOWN = "";

export const useDocumentStore = create<DocumentState>()(
  persist(
    (set) => ({
      hasDocument: false,
      fileName: null,
      markdown: EMPTY_MARKDOWN,
      paperSize: DEFAULT_PAPER_SIZE,
      orientation: DEFAULT_ORIENTATION,
      margins: { ...DEFAULT_MARGINS },
      styles: { ...DEFAULT_STYLES },
      openDocument: (markdown, fileName) =>
        set({
          hasDocument: true,
          markdown,
          fileName,
        }),
      setMarkdown: (markdown) => set({ markdown }),
      newDocument: () =>
        set({
          hasDocument: true,
          markdown: EMPTY_MARKDOWN,
          fileName: null,
        }),
      setPaperSize: (paperSize) => set({ paperSize }),
      setOrientation: (orientation) => set({ orientation }),
      setMargins: (margins) =>
        set((state) => ({
          margins: { ...state.margins, ...margins },
        })),
      setStyles: (styles) =>
        set((state) => ({
          styles: { ...state.styles, ...styles },
        })),
      resetPageSettings: () =>
        set({
          paperSize: DEFAULT_PAPER_SIZE,
          orientation: DEFAULT_ORIENTATION,
          margins: { ...DEFAULT_MARGINS },
        }),
      resetStyles: () =>
        set({
          styles: { ...DEFAULT_STYLES },
        }),
    }),
    {
      name: "taraxaco-document",
      partialize: (state) => ({
        hasDocument: state.hasDocument,
        fileName: state.fileName,
        markdown: state.markdown,
        paperSize: state.paperSize,
        orientation: state.orientation,
        margins: state.margins,
        styles: state.styles,
      }),
    },
  ),
);

/** A4 210×297mm, Letter 216×279mm — as CSS aspect-ratio strings. */
export function getPaperAspectRatio(
  paperSize: PaperSize,
  orientation: PageOrientation,
): string {
  const ratios = {
    a4: { portrait: "210 / 297", landscape: "297 / 210" },
    letter: { portrait: "216 / 279", landscape: "279 / 216" },
  } as const;

  return ratios[paperSize][orientation];
}

export function getDocumentFontFamily(font: DocumentFont): string {
  switch (font) {
    case "sans":
      return "Geist Variable, system-ui, sans-serif";
    case "mono":
      return "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    case "serif":
    default:
      return '"Iowan Old Style", Palatino, Georgia, serif';
  }
}
