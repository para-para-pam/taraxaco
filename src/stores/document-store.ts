import { create, type StoreApi } from "zustand";

import { appConfig } from "@/config/app-config";
import {
  loadSavedDocument,
  saveDocument,
  type SavedDocument,
} from "@/lib/document/document-persistence";
import { createDebouncedWriter } from "@/lib/document/debounced-writer";
import {
  parseLegacyDocument,
  parsePreferences,
  savePreferences as writePreferences,
  type DocumentPreferences,
} from "@/lib/document/document-preferences";
import type { PaperSize, PageOrientation, PageMargins, DocumentStyles } from "@/types/document";

interface DocumentState {
  documentRevision: number;
  hasDocument: boolean;
  fileName: string | null;
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
  openDocument: (markdown: string, fileName: string | null) => void;
  setMarkdown: (markdown: string) => void;
  newDocument: () => void;
  setPaperSize: (paperSize: PaperSize) => void;
  setOrientation: (orientation: PageOrientation) => void;
  setStartH2OnNewPage: (enabled: boolean) => void;
  setMargins: (margins: Partial<PageMargins>) => void;
  setStyles: (styles: Partial<DocumentStyles>) => void;
  resetPageSettings: () => void;
  resetStyles: () => void;
}

type Preferences = DocumentPreferences;
const EMPTY_MARKDOWN = "";
const persistenceStatus = create<{ error: string | null }>(() => ({ error: null }));

export function useDocumentPersistenceError(): string | null {
  return persistenceStatus((state) => state.error);
}

function setPersistenceError(error: unknown) {
  const message = error
    ? "Your changes could not be saved on this device. Download the Markdown source to keep a copy."
    : null;
  if (persistenceStatus.getState().error !== message)
    persistenceStatus.setState({ error: message });
}

const legacy = parseLegacyDocument();

const storedPreferences = parsePreferences();
let hasStoredPreferences = false;
try {
  hasStoredPreferences = localStorage.getItem(appConfig.storage.preferences) !== null;
} catch {
  // Preference writes will report the storage error when needed.
}

function savePreferences(preferences: Preferences) {
  return writePreferences(preferences, setPersistenceError);
}

function documentSnapshot(state: DocumentState): SavedDocument {
  return { hasDocument: state.hasDocument, fileName: state.fileName, markdown: state.markdown };
}

const documentWriter = createDebouncedWriter(saveDocument, 500, setPersistenceError);

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documentRevision: 0,
  hasDocument: legacy.hasDocument ?? false,
  fileName: legacy.fileName ?? null,
  markdown: legacy.markdown ?? EMPTY_MARKDOWN,
  paperSize:
    storedPreferences.paperSize ?? legacy.paperSize ?? appConfig.document.defaults.paperSize,
  orientation:
    storedPreferences.orientation ?? legacy.orientation ?? appConfig.document.defaults.orientation,
  startH2OnNewPage:
    storedPreferences.startH2OnNewPage ?? appConfig.document.defaults.startH2OnNewPage,
  margins: storedPreferences.margins ??
    legacy.margins ?? { ...appConfig.document.defaults.margins },
  styles: storedPreferences.styles ?? legacy.styles ?? { ...appConfig.document.defaults.styles },
  ...createDocumentActions(set),
  ...createPreferenceActions(set, get),
}));

type SetDocumentState = StoreApi<DocumentState>["setState"];
type DocumentActions = Pick<DocumentState, "openDocument" | "setMarkdown" | "newDocument">;
type PreferenceActions = Pick<
  DocumentState,
  | "setPaperSize"
  | "setOrientation"
  | "setStartH2OnNewPage"
  | "setMargins"
  | "setStyles"
  | "resetPageSettings"
  | "resetStyles"
>;

function createDocumentActions(set: SetDocumentState): DocumentActions {
  return {
    openDocument: (markdown, fileName) =>
      set((state) => {
        const next = {
          hasDocument: true,
          markdown,
          fileName,
          documentRevision: state.documentRevision + 1,
        };
        queueMicrotask(() => documentWriter.schedule({ ...next }));
        return next;
      }),
    setMarkdown: (markdown) =>
      set((state) => {
        const next = { markdown, documentRevision: state.documentRevision + 1 };
        queueMicrotask(() =>
          documentWriter.schedule({ ...documentSnapshot({ ...state, ...next }) }),
        );
        return next;
      }),
    newDocument: () =>
      set((state) => {
        const next = {
          hasDocument: true,
          markdown: EMPTY_MARKDOWN,
          fileName: null,
          documentRevision: state.documentRevision + 1,
        };
        queueMicrotask(() => documentWriter.schedule({ ...next }));
        return next;
      }),
  };
}

function createPreferenceActions(
  set: SetDocumentState,
  get: () => DocumentState,
): PreferenceActions {
  return {
    setPaperSize: (paperSize) =>
      set((state) => {
        const next = { paperSize };
        queueMicrotask(() => savePreferences({ ...state, ...next }));
        return next;
      }),
    setOrientation: (orientation) =>
      set((state) => {
        const next = { orientation };
        queueMicrotask(() => savePreferences({ ...state, ...next }));
        return next;
      }),
    setMargins: (margins) =>
      set((state) => {
        const next = { margins: { ...state.margins, ...margins } };
        queueMicrotask(() => savePreferences({ ...state, ...next }));
        return next;
      }),
    setStartH2OnNewPage: (enabled) =>
      set((state) => {
        const next = { startH2OnNewPage: enabled };
        queueMicrotask(() => savePreferences({ ...state, ...next }));
        return next;
      }),
    setStyles: (styles) =>
      set((state) => {
        const next = { styles: { ...state.styles, ...styles } };
        queueMicrotask(() => savePreferences({ ...state, ...next }));
        return next;
      }),
    resetPageSettings: () =>
      set(() => {
        const next = {
          paperSize: appConfig.document.defaults.paperSize,
          orientation: appConfig.document.defaults.orientation,
          startH2OnNewPage: appConfig.document.defaults.startH2OnNewPage,
          margins: { ...appConfig.document.defaults.margins },
        };
        queueMicrotask(() => savePreferences({ ...get(), ...next }));
        return next;
      }),
    resetStyles: () =>
      set(() => {
        const next = { styles: { ...appConfig.document.defaults.styles } };
        queueMicrotask(() => savePreferences({ ...get(), ...next }));
        return next;
      }),
  };
}

let hydration: Promise<void> | undefined;
export function hydrateDocumentStore(): Promise<void> {
  if (hydration) return hydration;
  const revision = useDocumentStore.getState().documentRevision;
  hydration = (async () => {
    try {
      const saved = await loadSavedDocument();
      const current = useDocumentStore.getState();
      if (current.documentRevision !== revision) {
        documentWriter.schedule(documentSnapshot(current));
        return;
      }
      if (saved) {
        useDocumentStore.setState(saved);
      } else if (legacy.markdown !== undefined) {
        await saveDocument(documentSnapshot(current));
      }
      if (!hasStoredPreferences) {
        if (!savePreferences(useDocumentStore.getState())) return;
        hasStoredPreferences = true;
      }
      try {
        localStorage.removeItem(appConfig.storage.document);
        setPersistenceError(null);
      } catch (error) {
        setPersistenceError(error);
      }
    } catch (error) {
      setPersistenceError(error);
    }
  })();
  return hydration;
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => void documentWriter.flush());
}
