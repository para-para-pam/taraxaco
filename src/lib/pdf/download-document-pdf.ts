import { getPdfFileBaseName } from "./pdf-file-name";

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
