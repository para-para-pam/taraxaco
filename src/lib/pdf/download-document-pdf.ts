import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import { getPdfFileBaseName } from "./pdf-file-name";

interface CreateDocumentPdfBlobInput {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
}

export async function createDocumentPdfBlob(input: CreateDocumentPdfBlobInput): Promise<Blob> {
  if (!input.markdown.trim()) {
    throw new Error("Cannot export an empty document.");
  }

  const [{ createPdfBlob }, { markdownToPdfDefinition }] = await Promise.all([
    import("./create-pdf-blob"),
    import("./markdown-to-pdf-definition"),
  ]);
  const definition = await markdownToPdfDefinition(input);
  return createPdfBlob(definition);
}

/**
 * Save a PDF blob that was already built for the preview.
 */
export function downloadPdfBlob(blob: Blob, fileName: string | null | undefined): void {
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
