import { appConfig } from "@/config/app-config";
import pdfMake from "pdfmake/build/pdfmake";
import vfs from "pdfmake/build/vfs_fonts";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { markdownToPdfDefinition } from "@/lib/pdf/markdown-to-pdf-definition";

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
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const pdf = await task.promise;
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const page = await pdf.getPage(index + 1);
      const content = await page.getTextContent();
      return content.items.flatMap((item) => ("str" in item ? [item.str] : []));
    }),
  );
  return { pages, pdf, destroy: () => task.destroy() };
}
