import type { openPdfInspection } from "./pdf-inspection";
import { mapInBatches } from "./map-in-batches";

/** Finish the active batch before destroying a PDF whose inspection failed. */
export async function readPdfPages(pdf: Awaited<ReturnType<typeof openPdfInspection>>) {
  try {
    return await mapInBatches(
      Array.from({ length: pdf.pageCount }, (_, index) => index + 1),
      2,
      (pageNumber) => pdf.readPage(pageNumber),
    );
  } catch (error) {
    await pdf.destroy().catch(() => undefined);
    throw error;
  }
}
