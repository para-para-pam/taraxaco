import { appConfig } from "@/config/app-config";
import pdfMake from "pdfmake/build/pdfmake";
import vfs from "pdfmake/build/vfs_fonts";
import { openPdfInspection } from "./pdf-inspection";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { markdownToPdfDefinition } from "@/lib/pdf/markdown-to-pdf-definition";
import { mapInBatches } from "./map-in-batches";

export const settings = {
  paperSize: "a4" as const,
  orientation: "portrait" as const,
  margins: appConfig.document.defaults.margins,
  styles: appConfig.document.defaults.styles,
};

interface PdfMakeStream {
  _pdfMakePages: Array<{
    items: Array<{
      type: string;
      item: { inlines: Array<{ text: string }> };
    }>;
  }>;
  resume(): void;
}

function remapFontsToRoboto(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(remapFontsToRoboto);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        key === "font" ? "Roboto" : remapFontsToRoboto(child),
      ]),
    );
  }
  return value;
}

export async function renderPdfText(markdown: string): Promise<string[]> {
  pdfMake.addVirtualFileSystem(vfs);
  const definition = await markdownToPdfDefinition({ ...settings, markdown });
  const pdfDefinition = remapFontsToRoboto({
    ...definition,
    defaultStyle: { ...definition.defaultStyle, font: "Roboto" },
  }) as TDocumentDefinitions;
  const stream = (await pdfMake.createPdf(pdfDefinition).getStream()) as unknown as PdfMakeStream;
  const lines = stream._pdfMakePages.flatMap((page) =>
    page.items
      .filter((item) => item.type === "line")
      .flatMap((item) => item.item.inlines.map((inline) => inline.text)),
  );
  stream.resume();
  return lines;
}

export async function renderPdfPages(markdown: string) {
  pdfMake.addVirtualFileSystem(vfs);
  const definition = await markdownToPdfDefinition({ ...settings, markdown });
  const pdfDefinition = remapFontsToRoboto({
    ...definition,
    defaultStyle: { ...definition.defaultStyle, font: "Roboto" },
  }) as TDocumentDefinitions;
  const blob = await pdfMake.createPdf(pdfDefinition).getBlob();
  const pdf = await openPdfInspection(new Uint8Array(await blob.arrayBuffer()));
  try {
    const pages = await mapInBatches(
      Array.from({ length: pdf.pageCount }, (_, index) => index + 1),
      2,
      async (pageNumber) => [(await pdf.readPage(pageNumber)).text],
    );
    return { pages, pdf, destroy: () => pdf.destroy() };
  } catch (error) {
    await pdf.destroy().catch(() => undefined);
    throw error;
  }
}
