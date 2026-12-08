import { afterAll } from "vitest";
import {
  createPdfRuntime,
  NULL_PTR,
  type PdfRuntimeModule,
  type Ptr,
} from "@embedpdf/engine-runtime";

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  height: number;
  fontName: string;
}
interface PdfDestination {
  pageIndex: number;
}
interface PdfAnnotation {
  subtype: "Link";
  url?: string;
  dest?: string | PdfDestination;
}
interface PdfInspectionPage {
  width: number;
  height: number;
  text: string;
  items: PdfTextItem[];
  annotations: PdfAnnotation[];
  images: Array<{ width: number; height: number }>;
}

let runtime: Promise<PdfRuntimeModule> | undefined;
async function getRuntime() {
  return (runtime ??= createPdfRuntime({ prefer: "wasm" }).then((value) => {
    value.fn.FPDF_InitLibrary();
    return value;
  }));
}
afterAll(async () => {
  const current = runtime;
  runtime = undefined;
  if (current) {
    const rt = await current;
    rt.fn.FPDF_DestroyLibrary();
    await rt.destroy();
  }
});

/** Test-only inspection through the same PDFium WASM release as the preview.
 * All native handles and temporary allocations stay inside this adapter. */
export async function openPdfInspection(bytes: Uint8Array) {
  const runtime = await getRuntime();
  const { fn, mem } = runtime;
  const data = mem.alloc(bytes.length);
  mem.writeBytes(data, bytes);
  const document = fn.FPDF_LoadMemDocument64(data, bytes.length, "");
  if (!document) {
    mem.free(data);
    throw new Error(`Could not inspect PDF (${fn.FPDF_GetLastError()})`);
  }
  const reader = new PdfInspectionReader(runtime, document);
  try {
    reader.readDestinations();
  } catch (error) {
    fn.FPDF_CloseDocument(document);
    mem.free(data);
    throw error;
  }
  let closed = false;
  return {
    pageCount: fn.FPDF_GetPageCount(document),
    destinations: reader.destinations,
    async readPage(pageNumber: number): Promise<PdfInspectionPage> {
      if (closed) throw new Error("PDF inspection is closed");
      return reader.readPage(pageNumber);
    },
    async destroy() {
      if (closed) return;
      closed = true;
      fn.FPDF_CloseDocument(document);
      mem.free(data);
    },
  };
}

class PdfInspectionReader {
  readonly destinations = new Map<string, PdfDestination>();
  private readonly destinationNames = new Map<Ptr, string>();
  private readonly runtime: PdfRuntimeModule;
  private readonly document: Ptr;

  constructor(runtime: PdfRuntimeModule, document: Ptr) {
    this.runtime = runtime;
    this.document = document;
  }
  private memory<T>(size: number, read: (ptr: Ptr) => T): T {
    const { mem } = this.runtime;
    const ptr = mem.alloc(size);
    try {
      return read(ptr);
    } finally {
      mem.free(ptr);
    }
  }

  readDestinations() {
    const { fn, mem } = this.runtime;
    const { document, destinations, destinationNames } = this;
    for (let index = 0; index < fn.FPDF_CountNamedDests(document); index++) {
      this.memory(8, (length) => {
        fn.FPDF_GetNamedDest(document, index, NULL_PTR, length);
        const size = Number(mem.peek(length, "i32"));
        if (size <= 0) throw new Error("PDF destination name is unavailable");
        this.memory(size, (buffer) => {
          const dest = fn.FPDF_GetNamedDest(document, index, buffer, length);
          const name = mem.readU16String(buffer);
          destinations.set(name, { pageIndex: fn.FPDFDest_GetDestPageIndex(document, dest) });
          destinationNames.set(dest, name);
        });
      });
    }
  }
  readPage(pageNumber: number): PdfInspectionPage {
    const { fn } = this.runtime;
    const page = fn.FPDF_LoadPage(this.document, pageNumber - 1);
    if (!page) throw new Error("PDF page is unavailable");
    let textPage = NULL_PTR;
    try {
      textPage = fn.FPDFText_LoadPage(page);
      if (!textPage) throw new Error("PDF text is unavailable");
      const { text, items } = this.readText(textPage);
      return {
        width: fn.FPDF_GetPageWidth(page),
        height: fn.FPDF_GetPageHeight(page),
        text,
        items,
        annotations: this.readAnnotations(page),
        images: this.readImages(page),
      };
    } finally {
      if (textPage) fn.FPDFText_ClosePage(textPage);
      fn.FPDF_ClosePage(page);
    }
  }
  private readFontName(textPage: Ptr, index: number, buffer: Ptr) {
    const { fn, mem } = this.runtime;
    const size = fn.FPDFText_GetFontInfo(textPage, index, NULL_PTR, 0, (buffer + 16n) as Ptr);
    return size > 0
      ? this.memory(size, (font) => {
          fn.FPDFText_GetFontInfo(textPage, index, font, size, (buffer + 16n) as Ptr);
          return mem.readU8String(font);
        })
      : "";
  }
  private readText(textPage: Ptr) {
    const { fn, mem } = this.runtime;
    const items: PdfTextItem[] = [];
    let current: (PdfTextItem & { object: Ptr }) | undefined;
    let text = "";
    const flush = () => {
      if (current?.str.trim()) {
        const { object: _object, ...item } = current;
        items.push({ ...item, str: item.str.trim() });
      }
      current = undefined;
    };
    this.memory(32, (buffer) => {
      for (let index = 0; index < fn.FPDFText_CountChars(textPage); index++) {
        const code = fn.FPDFText_GetUnicode(textPage, index);
        if (!code) continue;
        const char = String.fromCodePoint(code);
        text += char;
        if (/[\r\n]/.test(char)) {
          flush();
          continue;
        }
        const object = fn.FPDFText_GetTextObject(textPage, index);
        fn.FPDFText_GetCharOrigin(textPage, index, buffer, (buffer + 8n) as Ptr);
        const x = Number(mem.peek(buffer, "f64"));
        const y = Number(mem.peek(buffer, "f64", 8));
        if (differentTextItem(current, object, y)) flush();
        if (!current) {
          current = this.readTextItem(textPage, index, buffer, object, x, y);
        }
        current.str += char;
      }
      flush();
    });

    return { text: text.replace(/\s+/g, " ").trim(), items };
  }
  private readTextItem(
    textPage: Ptr,
    index: number,
    buffer: Ptr,
    object: Ptr,
    x: number,
    y: number,
  ) {
    const { fn } = this.runtime;
    const fontName = this.readFontName(textPage, index, buffer);
    return {
      str: "",
      x,
      y,
      height: fn.FPDFText_GetFontSize(textPage, index),
      fontName,
      object,
    };
  }
  private readAnnotations(page: Ptr) {
    const { fn, mem } = this.runtime;
    const { document, destinationNames } = this;
    const annotations: PdfAnnotation[] = [];
    this.memory(16, (buffer) => {
      const linkBuffer = (buffer + 8n) as Ptr;
      mem.poke(buffer, "i32", 0);
      while (fn.FPDFLink_Enumerate(page, buffer, linkBuffer)) {
        const link = mem.peek(linkBuffer, "ptr") as Ptr;
        const dest = fn.FPDFLink_GetDest(document, link);
        if (dest) {
          const name = destinationNames.get(dest);
          annotations.push({
            subtype: "Link",
            dest: name ?? { pageIndex: fn.FPDFDest_GetDestPageIndex(document, dest) },
          });
        } else {
          const action = fn.FPDFLink_GetAction(link);
          const size = action ? fn.FPDFAction_GetURIPath(document, action, NULL_PTR, 0) : 0;
          const url =
            size > 0
              ? this.memory(size, (uri) => {
                  fn.FPDFAction_GetURIPath(document, action, uri, size);
                  return mem.readU8String(uri);
                })
              : undefined;
          annotations.push({ subtype: "Link", url });
        }
      }
    });

    return annotations;
  }
  private readImages(page: Ptr) {
    const { fn, mem } = this.runtime;
    const images: PdfInspectionPage["images"] = [];
    for (let index = 0; index < fn.FPDFPage_CountObjects(page); index++) {
      const object = fn.FPDFPage_GetObject(page, index);
      if (fn.FPDFPageObj_GetType(object) !== 3) continue;
      this.memory(8, (buffer) => {
        if (!fn.FPDFImageObj_GetImagePixelSize(object, buffer, (buffer + 4n) as Ptr))
          throw new Error("PDF image dimensions are unavailable");
        images.push({
          width: Number(mem.peek(buffer, "i32")),
          height: Number(mem.peek(buffer, "i32", 4)),
        });
      });
    }

    return images;
  }
}

function differentTextItem(
  current: (PdfTextItem & { object: Ptr }) | undefined,
  object: Ptr,
  y: number,
) {
  return current && (current.object !== object || Math.abs(current.y - y) > 0.1);
}
