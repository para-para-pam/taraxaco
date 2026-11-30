import type { TDocumentDefinitions } from "pdfmake/interfaces";
import robotoRegularUrl from "@/assets/fonts/Roboto-Regular.ttf?url";
import robotoMediumUrl from "@/assets/fonts/Roboto-Medium.ttf?url";
import robotoItalicUrl from "@/assets/fonts/Roboto-Italic.ttf?url";
import robotoMediumItalicUrl from "@/assets/fonts/Roboto-MediumItalic.ttf?url";
import serifRegularUrl from "@/assets/fonts/LiberationSerif-Regular.ttf?url";
import serifBoldUrl from "@/assets/fonts/LiberationSerif-Bold.ttf?url";
import serifItalicUrl from "@/assets/fonts/LiberationSerif-Italic.ttf?url";
import serifBoldItalicUrl from "@/assets/fonts/LiberationSerif-BoldItalic.ttf?url";
import monoRegularUrl from "@/assets/fonts/LiberationMono-Regular.ttf?url";
import monoBoldUrl from "@/assets/fonts/LiberationMono-Bold.ttf?url";
import monoItalicUrl from "@/assets/fonts/LiberationMono-Italic.ttf?url";
import monoBoldItalicUrl from "@/assets/fonts/LiberationMono-BoldItalic.ttf?url";

interface PdfMakeApi {
  addVirtualFileSystem(vfs: Record<string, string>): void;
  addFonts(fonts: Record<string, PdfFontFamily>): void;
  createPdf(definition: TDocumentDefinitions): {
    getBlob(): Promise<Blob>;
  };
}

interface PdfFontFamily {
  normal: string;
  bold: string;
  italics: string;
  bolditalics: string;
}

const SERIF_FILES = {
  "LiberationSerif-Regular.ttf": serifRegularUrl,
  "LiberationSerif-Bold.ttf": serifBoldUrl,
  "LiberationSerif-Italic.ttf": serifItalicUrl,
  "LiberationSerif-BoldItalic.ttf": serifBoldItalicUrl,
} as const;

const MONO_FILES = {
  "LiberationMono-Regular.ttf": monoRegularUrl,
  "LiberationMono-Bold.ttf": monoBoldUrl,
  "LiberationMono-Italic.ttf": monoItalicUrl,
  "LiberationMono-BoldItalic.ttf": monoBoldItalicUrl,
} as const;

const SANS_FILES = {
  "Roboto-Regular.ttf": robotoRegularUrl,
  "Roboto-Medium.ttf": robotoMediumUrl,
  "Roboto-Italic.ttf": robotoItalicUrl,
  "Roboto-MediumItalic.ttf": robotoMediumItalicUrl,
} as const;

// Shared by footnote measurement and final PDF generation. Keep every style
// available within a required family, but fetch each file only once per session.
const families = {
  Roboto: SANS_FILES,
  LiberationSerif: SERIF_FILES,
  LiberationMono: MONO_FILES,
};
type FontFamily = keyof typeof families;
const fontFiles = new Map<string, Promise<string>>();
const fontFamilies = new Map<FontFamily, Promise<void>>();

export async function loadPdfFonts(
  definition: TDocumentDefinitions,
  additionalContent?: unknown,
): Promise<PdfMakeApi> {
  const pdfMake = unwrapPdfMake(await import("pdfmake/build/pdfmake"));
  const required = new Set<FontFamily>();
  collectFamilies(definition, required);
  collectFamilies(additionalContent, required);
  const defaultFont = definition.defaultStyle?.font ?? "Roboto";
  if (isFontFamily(defaultFont)) required.add(defaultFont);
  await Promise.all([...required].map((family) => loadFontFamily(pdfMake, family)));
  return pdfMake;
}

function loadFontFamily(pdfMake: PdfMakeApi, family: FontFamily): Promise<void> {
  let loading = fontFamilies.get(family);
  if (!loading) {
    loading = registerFontFamily(pdfMake, family).catch((error: unknown) => {
      fontFamilies.delete(family);
      throw error;
    });
    fontFamilies.set(family, loading);
  }
  return loading;
}

async function registerFontFamily(pdfMake: PdfMakeApi, family: FontFamily): Promise<void> {
  const files = Object.entries(families[family]);
  const entries = await Promise.all(
    files.map(async ([name, url]) => [name, await loadFontFile(url)] as const),
  );
  pdfMake.addVirtualFileSystem(Object.fromEntries(entries));
  const names = files.map(([name]) => name);
  pdfMake.addFonts({
    [family]: {
      normal: names[0]!,
      bold: names[1]!,
      italics: names[2]!,
      bolditalics: names[3]!,
    },
  });
}

function isFontFamily(value: string): value is FontFamily {
  return Object.hasOwn(families, value);
}

// Definitions produced by our Markdown renderer contain explicit font overrides
// for code. Include note content before measurement replaces it with positions.
function collectFamilies(value: unknown, required: Set<FontFamily>): void {
  if (!value || typeof value !== "object") return;
  const font = (value as { font?: unknown }).font;
  if (typeof font === "string" && isFontFamily(font)) required.add(font);
  for (const child of Object.values(value)) collectFamilies(child, required);
}

function loadFontFile(url: string): Promise<string> {
  let loading = fontFiles.get(url);
  if (!loading) {
    loading = fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Could not load font ${url}`);
        return arrayBufferToBase64(await response.arrayBuffer());
      })
      .catch((error: unknown) => {
        fontFiles.delete(url);
        throw error;
      });
    fontFiles.set(url, loading);
  }
  return loading;
}

function unwrapPdfMake(module: unknown): PdfMakeApi {
  const candidate = unwrapDefault(module);
  if (
    candidate &&
    typeof candidate === "object" &&
    "createPdf" in candidate &&
    "addVirtualFileSystem" in candidate &&
    "addFonts" in candidate
  ) {
    return candidate as PdfMakeApi;
  }
  throw new Error("Could not load the PDF library.");
}

function unwrapDefault(module: unknown): unknown {
  if (module && typeof module === "object" && "default" in module && module.default) {
    return module.default;
  }
  return module;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}
