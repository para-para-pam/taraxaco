import { appConfig } from "@/config/app-config";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import type { SavedDocument } from "./document-persistence";

export interface DocumentPreferences {
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
}

export function parseLegacyDocument(): Partial<SavedDocument & DocumentPreferences> {
  try {
    const raw = localStorage.getItem(appConfig.storage.document);
    if (!raw) return {};
    const value = JSON.parse(raw) as { state?: Record<string, unknown> };
    const state = value.state;
    if (!state) return {};
    return {
      hasDocument: typeof state.hasDocument === "boolean" ? state.hasDocument : false,
      fileName: typeof state.fileName === "string" ? state.fileName : null,
      markdown: typeof state.markdown === "string" ? state.markdown : "",
      paperSize: state.paperSize as PaperSize,
      orientation: state.orientation as PageOrientation,
      margins: state.margins as PageMargins,
      styles: state.styles as DocumentStyles,
    };
  } catch {
    return {};
  }
}

export function parsePreferences(): Partial<DocumentPreferences> {
  try {
    const raw = localStorage.getItem(appConfig.storage.preferences);
    if (!raw) return {};
    const value = JSON.parse(raw) as Partial<DocumentPreferences>;
    return {
      ...(value.paperSize ? { paperSize: value.paperSize } : {}),
      ...(value.orientation ? { orientation: value.orientation } : {}),
      ...(typeof value.startH2OnNewPage === "boolean"
        ? { startH2OnNewPage: value.startH2OnNewPage }
        : {}),
      ...(value.margins ? { margins: value.margins } : {}),
      ...(value.styles ? { styles: value.styles } : {}),
    };
  } catch {
    return {};
  }
}

export function savePreferences(
  preferences: DocumentPreferences,
  onError: (error: unknown) => void,
): boolean {
  try {
    const stored: DocumentPreferences = {
      paperSize: preferences.paperSize,
      orientation: preferences.orientation,
      startH2OnNewPage: preferences.startH2OnNewPage,
      margins: preferences.margins,
      styles: preferences.styles,
    };
    localStorage.setItem(appConfig.storage.preferences, JSON.stringify(stored));
    return true;
  } catch {
    onError(new Error("Preferences could not be saved."));
    return false;
  }
}
