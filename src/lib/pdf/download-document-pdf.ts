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

/**
 * Build a selectable-text PDF from Markdown and download it as a file.
 */
export async function downloadDocumentPdf(
  input: DownloadDocumentPdfInput,
): Promise<void> {
  if (!input.markdown.trim()) {
    throw new Error("Cannot export an empty document.");
  }

  const definition = await markdownToPdfDefinition(input);
  const blob = await createPdfBlob(definition);
  const filename = `${getPdfFileBaseName(input.fileName)}.pdf`;
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
