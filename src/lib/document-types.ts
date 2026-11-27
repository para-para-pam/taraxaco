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
