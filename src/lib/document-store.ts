import { create } from "zustand";
import { persist } from "zustand/middleware";

import { appConfig } from "@/config/app-config";
import type { PaperSize, PageOrientation, PageMargins, DocumentStyles } from "./document-types";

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

const EMPTY_MARKDOWN = "";

export const useDocumentStore = create<DocumentState>()(
  persist(
    (set) => ({
      hasDocument: false,
      fileName: null,
      markdown: EMPTY_MARKDOWN,
      paperSize: appConfig.document.defaults.paperSize,
      orientation: appConfig.document.defaults.orientation,
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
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
          paperSize: appConfig.document.defaults.paperSize,
          orientation: appConfig.document.defaults.orientation,
          margins: { ...appConfig.document.defaults.margins },
        }),
      resetStyles: () =>
        set({
          styles: { ...appConfig.document.defaults.styles },
        }),
    }),
    {
      name: appConfig.storage.document,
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
