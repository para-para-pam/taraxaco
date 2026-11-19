import type {
  DocumentStyles,
  PageMargins,
  PageOrientation,
  PaperSize,
} from "@/lib/document-store";
import { createPdfBlob } from "@/lib/pdf/create-pdf-blob";
import { markdownToPdfDefinition } from "@/lib/pdf/markdown-to-pdf-definition";
import { getPdfFileBaseName } from "@/lib/pdf/pdf-file-name";

export interface DownloadDocumentPdfInput {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  styles: DocumentStyles;
  fileName: string | null;
}

export async function createDocumentPdfBlob(
  input: Omit<DownloadDocumentPdfInput, "fileName">,
): Promise<Blob> {
  if (!input.markdown.trim()) {
    throw new Error("Cannot export an empty document.");
  }

  const definition = await markdownToPdfDefinition(input);
  return createPdfBlob(definition);
}

/**
 * Save a PDF blob that was already built for the preview.
 */
export function downloadPdfBlob(
  blob: Blob,
  fileName: string | null | undefined,
): void {
  const filename = `${getPdfFileBaseName(fileName)}.pdf`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * Build a selectable-text PDF from Markdown and download it as a file.
 */
export async function downloadDocumentPdf(
  input: DownloadDocumentPdfInput,
): Promise<void> {
  const blob = await createDocumentPdfBlob(input);
  downloadPdfBlob(blob, input.fileName);
}
