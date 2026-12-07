import { readFileSync } from "node:fs";
import pdfMake from "pdfmake/build/pdfmake";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { appConfig } from "@/config/app-config";
import { markdownToPdfDefinition } from "@/lib/pdf/markdown-to-pdf-definition";
import type { PdfDefinitionInput } from "@/lib/pdf/markdown-to-pdf-definition";
import { mapInBatches } from "./map-in-batches";

export const syntaxSettings = {
  paperSize: "a4",
  orientation: "portrait",
  margins: appConfig.document.defaults.margins,
  styles: appConfig.document.defaults.styles,
} satisfies Omit<PdfDefinitionInput, "markdown">;

export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function records(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(records);
  const node = record(value);
  return node ? [node, ...Object.values(node).flatMap(records)] : [];
}

/** Read only printable content, excluding IDs, URLs, font names and metadata. */
export function pdfText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(pdfText).join("");
  const node = record(value);
  if (!node) return "";
  return [node.text, node.stack, node.columns, record(node.table)?.body].map(pdfText).join("");
}

export const normalizeText = (value: string) => value.replace(/\s+/g, " ").trim();

let fontsLoaded = false;
function loadLocalFonts() {
  if (fontsLoaded) return;
  const families = {
    Roboto: [
      "Roboto-Regular.ttf",
      "Roboto-Medium.ttf",
      "Roboto-Italic.ttf",
      "Roboto-MediumItalic.ttf",
    ],
    LiberationSerif: [
      "LiberationSerif-Regular.ttf",
      "LiberationSerif-Bold.ttf",
      "LiberationSerif-Italic.ttf",
      "LiberationSerif-BoldItalic.ttf",
    ],
    LiberationMono: [
      "LiberationMono-Regular.ttf",
      "LiberationMono-Bold.ttf",
      "LiberationMono-Italic.ttf",
      "LiberationMono-BoldItalic.ttf",
    ],
  };
  pdfMake.addVirtualFileSystem(
    Object.fromEntries(
      Object.values(families)
        .flat()
        .map((file) => [file, readFileSync(`src/assets/fonts/${file}`).toString("base64")]),
    ),
  );
  pdfMake.addFonts(
    Object.fromEntries(
      Object.entries(families).map(([family, files]) => [
        family,
        {
          normal: files[0]!,
          bold: files[1]!,
          italics: files[2]!,
          bolditalics: files[3]!,
        },
      ]),
    ),
  );
  fontsLoaded = true;
}

/** Use actual bundled fonts, without changing the document's font assignments. */
export async function openSyntaxPdf(
  markdown: string,
  overrides: Partial<Omit<PdfDefinitionInput, "markdown">> = {},
) {
  loadLocalFonts();
  const definition = await markdownToPdfDefinition({ ...syntaxSettings, ...overrides, markdown });
  const blob = await pdfMake.createPdf(definition).getBlob();
  return openPdfBlob(blob);
}

export async function openPdfBlob(blob: Blob) {
  const task = getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    useSystemFonts: false,
    fontExtraProperties: true,
  });
  try {
    const pdf = await task.promise;
    const pages = await mapInBatches(
      Array.from({ length: pdf.numPages }, (_, index) => index + 1),
      2,
      async (pageNumber) => {
        const page = await pdf.getPage(pageNumber);
        // Font inspection needs the display objects, which text extraction
        // alone does not populate in PDF.js 6.
        await page.getOperatorList();
        const content = await page.getTextContent();
        return {
          page,
          text: normalizeText(
            content.items.flatMap((item) => ("str" in item ? [item.str] : [])).join(" "),
          ),
          items: content.items.flatMap((item) => ("str" in item ? [item] : [])),
          annotations: await page.getAnnotations(),
        };
      },
    );
    return { pdf, pages, destroy: () => task.destroy() };
  } catch (error) {
    // A teardown failure must not replace the original loading or inspection error.
    await task.destroy().catch(() => undefined);
    throw error;
  }
}
