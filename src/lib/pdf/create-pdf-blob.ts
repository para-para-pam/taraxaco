import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { loadPdfFonts } from "./pdf-font-loader";

export async function createPdfBlob(definition: TDocumentDefinitions): Promise<Blob> {
  const pdfMake = await loadPdfFonts(definition);
  return pdfMake.createPdf(definition).getBlob();
}
