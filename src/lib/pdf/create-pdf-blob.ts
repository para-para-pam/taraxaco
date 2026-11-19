import type { TDocumentDefinitions } from "pdfmake/interfaces";
import serifRegularUrl from "@/assets/fonts/LiberationSerif-Regular.ttf?url";
import serifBoldUrl from "@/assets/fonts/LiberationSerif-Bold.ttf?url";
import serifItalicUrl from "@/assets/fonts/LiberationSerif-Italic.ttf?url";
import serifBoldItalicUrl from "@/assets/fonts/LiberationSerif-BoldItalic.ttf?url";
import monoRegularUrl from "@/assets/fonts/LiberationMono-Regular.ttf?url";
import monoBoldUrl from "@/assets/fonts/LiberationMono-Bold.ttf?url";
import monoItalicUrl from "@/assets/fonts/LiberationMono-Italic.ttf?url";
import monoBoldItalicUrl from "@/assets/fonts/LiberationMono-BoldItalic.ttf?url";
import robotoRegularUrl from "@/assets/fonts/Roboto-Regular.ttf?url";
import robotoMediumUrl from "@/assets/fonts/Roboto-Medium.ttf?url";
import robotoItalicUrl from "@/assets/fonts/Roboto-Italic.ttf?url";
import robotoMediumItalicUrl from "@/assets/fonts/Roboto-MediumItalic.ttf?url";
import { PDF_FONT } from "@/lib/pdf/markdown-to-pdf-definition";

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

let loading: Promise<PdfMakeApi> | null = null;

export async function createPdfBlob(
  definition: TDocumentDefinitions,
): Promise<Blob> {
  const pdfMake = await loadPdfMake();
  return pdfMake.createPdf(definition).getBlob();
}

function loadPdfMake(): Promise<PdfMakeApi> {
  loading ??= loadPdfMakeClient().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function loadPdfMakeClient(): Promise<PdfMakeApi> {
  const [pdfMakeModule, vfsModule] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);

  const pdfMake = unwrapPdfMake(pdfMakeModule);
  pdfMake.addVirtualFileSystem(unwrapVfs(vfsModule));

  const extraVfs = await loadFontVfs({
    ...SERIF_FILES,
    ...MONO_FILES,
    ...SANS_FILES,
  });
  pdfMake.addVirtualFileSystem(extraVfs);
  pdfMake.addFonts({
    [PDF_FONT.serif]: {
      normal: "LiberationSerif-Regular.ttf",
      bold: "LiberationSerif-Bold.ttf",
      italics: "LiberationSerif-Italic.ttf",
      bolditalics: "LiberationSerif-BoldItalic.ttf",
    },
    [PDF_FONT.sans]: {
      normal: "Roboto-Regular.ttf",
      bold: "Roboto-Medium.ttf",
      italics: "Roboto-Italic.ttf",
      bolditalics: "Roboto-MediumItalic.ttf",
    },
    [PDF_FONT.mono]: {
      normal: "LiberationMono-Regular.ttf",
      bold: "LiberationMono-Bold.ttf",
      italics: "LiberationMono-Italic.ttf",
      bolditalics: "LiberationMono-BoldItalic.ttf",
    },
  });

  return pdfMake;
}

async function loadFontVfs(
  files: Record<string, string>,
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    Object.entries(files).map(async ([name, url]) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Could not load font ${name}`);
      }
      const buffer = await response.arrayBuffer();
      return [name, arrayBufferToBase64(buffer)] as const;
    }),
  );

  return Object.fromEntries(entries);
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

function unwrapVfs(module: unknown): Record<string, string> {
  const candidate = unwrapDefault(module);
  if (isVfs(candidate)) {
    return candidate;
  }
  if (
    candidate &&
    typeof candidate === "object" &&
    "vfs" in candidate &&
    isVfs(candidate.vfs)
  ) {
    return candidate.vfs;
  }
  throw new Error("Could not load PDF fonts.");
}

function unwrapDefault(module: unknown): unknown {
  if (
    module &&
    typeof module === "object" &&
    "default" in module &&
    module.default
  ) {
    return module.default;
  }
  return module;
}

function isVfs(value: unknown): value is Record<string, string> {
  return (
    !!value &&
    typeof value === "object" &&
    "Roboto-Regular.ttf" in value &&
    typeof value["Roboto-Regular.ttf"] === "string"
  );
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
