import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

import { appConfig } from "@/config/app-config";
import type { PaperSize, PageOrientation, PageMargins, DocumentStyles } from "./document-types";

export interface DocumentState {
  documentRevision: number;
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

const persistenceStatus = create<{ error: string | null }>(() => ({ error: null }));

export function useDocumentPersistenceError(): string | null {
  return persistenceStatus((state) => state.error);
}

function setPersistenceError(error: string | null) {
  if (persistenceStatus.getState().error !== error) {
    persistenceStatus.setState({ error });
  }
}

const guardedStorage: StateStorage = {
  getItem(name) {
    try {
      return localStorage.getItem(name);
    } catch {
      setPersistenceError("Local storage is unavailable. Your changes may not survive a reload.");
      return null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, value);
      setPersistenceError(null);
    } catch {
      setPersistenceError(
        "Your changes could not be saved on this device. Download the Markdown source to keep a copy.",
      );
    }
  },
  removeItem(name) {
    try {
      localStorage.removeItem(name);
      setPersistenceError(null);
    } catch {
      setPersistenceError("Saved data could not be removed from this device.");
    }
  },
};

export const useDocumentStore = create<DocumentState>()(
  persist(
    (set) => ({
      documentRevision: 0,
      hasDocument: false,
      fileName: null,
      markdown: EMPTY_MARKDOWN,
      paperSize: appConfig.document.defaults.paperSize,
      orientation: appConfig.document.defaults.orientation,
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
      openDocument: (markdown, fileName) =>
        set((state) => ({
          hasDocument: true,
          markdown,
          fileName,
          documentRevision: state.documentRevision + 1,
        })),
      setMarkdown: (markdown) =>
        set((state) => ({ markdown, documentRevision: state.documentRevision + 1 })),
      newDocument: () =>
        set((state) => ({
          hasDocument: true,
          markdown: EMPTY_MARKDOWN,
          fileName: null,
          documentRevision: state.documentRevision + 1,
        })),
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
      storage: createJSONStorage(() => guardedStorage),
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
