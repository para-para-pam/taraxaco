import { afterAll } from "vitest";
import {
  createPdfRuntime,
  NULL_PTR,
  type PdfRuntimeModule,
  type Ptr,
} from "@embedpdf/engine-runtime";

export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  height: number;
  fontName: string;
}
export interface PdfDestination {
  pageIndex: number;
}
export interface PdfAnnotation {
  subtype: "Link";
  url?: string;
  dest?: string | PdfDestination;
}
export interface PdfInspectionPage {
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
  const { fn, mem } = await getRuntime();
  const data = mem.alloc(bytes.length);
  mem.writeBytes(data, bytes);
  const document = fn.FPDF_LoadMemDocument64(data, bytes.length, "");
  if (!document) {
    mem.free(data);
    throw new Error(`Could not inspect PDF (${fn.FPDF_GetLastError()})`);
  }
  let closed = false;
  function memory<T>(size: number, read: (ptr: Ptr) => T): T {
    const ptr = mem.alloc(size);
    try {
      return read(ptr);
    } finally {
      mem.free(ptr);
    }
  }
  const destinations = new Map<string, PdfDestination>();
  const destinationNames = new Map<Ptr, string>();
  try {
    for (let index = 0; index < fn.FPDF_CountNamedDests(document); index++) {
      memory(8, (length) => {
        fn.FPDF_GetNamedDest(document, index, NULL_PTR, length);
        const size = Number(mem.peek(length, "i32"));
        if (size <= 0) throw new Error("PDF destination name is unavailable");
        memory(size, (buffer) => {
          const dest = fn.FPDF_GetNamedDest(document, index, buffer, length);
          const name = mem.readU16String(buffer);
          destinations.set(name, { pageIndex: fn.FPDFDest_GetDestPageIndex(document, dest) });
          destinationNames.set(dest, name);
        });
      });
    }
  } catch (error) {
    fn.FPDF_CloseDocument(document);
    mem.free(data);
    throw error;
  }
  return {
    pageCount: fn.FPDF_GetPageCount(document),
    destinations,
    async readPage(pageNumber: number): Promise<PdfInspectionPage> {
      if (closed) throw new Error("PDF inspection is closed");
      const page = fn.FPDF_LoadPage(document, pageNumber - 1);
      if (!page) throw new Error("PDF page is unavailable");
      let textPage = NULL_PTR;
      try {
        textPage = fn.FPDFText_LoadPage(page);
        if (!textPage) throw new Error("PDF text is unavailable");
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
        memory(32, (buffer) => {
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
            if (current && (current.object !== object || Math.abs(current.y - y) > 0.1)) flush();
            if (!current) {
              const size = fn.FPDFText_GetFontInfo(
                textPage,
                index,
                NULL_PTR,
                0,
                (buffer + 16n) as Ptr,
              );
              const fontName =
                size > 0
                  ? memory(size, (font) => {
                      fn.FPDFText_GetFontInfo(textPage, index, font, size, (buffer + 16n) as Ptr);
                      return mem.readU8String(font);
                    })
                  : "";
              current = {
                str: "",
                x,
                y,
                height: fn.FPDFText_GetFontSize(textPage, index),
                fontName,
                object,
              };
            }
            current.str += char;
          }
          flush();
        });
        const annotations: PdfAnnotation[] = [];
        memory(16, (buffer) => {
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
                  ? memory(size, (uri) => {
                      fn.FPDFAction_GetURIPath(document, action, uri, size);
                      return mem.readU8String(uri);
                    })
                  : undefined;
              annotations.push({ subtype: "Link", url });
            }
          }
        });
        const images: PdfInspectionPage["images"] = [];
        for (let index = 0; index < fn.FPDFPage_CountObjects(page); index++) {
          const object = fn.FPDFPage_GetObject(page, index);
          if (fn.FPDFPageObj_GetType(object) !== 3) continue;
          memory(8, (buffer) => {
            if (!fn.FPDFImageObj_GetImagePixelSize(object, buffer, (buffer + 4n) as Ptr))
              throw new Error("PDF image dimensions are unavailable");
            images.push({
              width: Number(mem.peek(buffer, "i32")),
              height: Number(mem.peek(buffer, "i32", 4)),
            });
          });
        }
        return {
          width: fn.FPDF_GetPageWidth(page),
          height: fn.FPDF_GetPageHeight(page),
          text: text.replace(/\s+/g, " ").trim(),
          items,
          annotations,
          images,
        };
      } finally {
        if (textPage) fn.FPDFText_ClosePage(textPage);
        fn.FPDF_ClosePage(page);
      }
    },
    async destroy() {
      if (closed) return;
      closed = true;
      fn.FPDF_CloseDocument(document);
      mem.free(data);
    },
  };
}
