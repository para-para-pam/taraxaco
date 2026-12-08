import {
  localEngine,
  type LocalEngine,
  type LocalDocumentHandle,
  type PageRenderRaster,
} from "@embedpdf/engine";
import workerUrl from "@embedpdf/engine/workers/embedpdf-worker.js?url";
import wasmUrl from "@embedpdf/engine-runtime-wasm32/embedpdf.wasm?url";

export interface PdfRenderTask {
  promise: Promise<void>;
  cancel(): void;
}
export interface PreviewPdfDocument {
  pageCount: number;
  renderPage(input: {
    canvas: HTMLCanvasElement;
    pageNumber: number;
    width: number;
  }): PdfRenderTask;
}
export interface PreviewPdfTask {
  promise: Promise<PreviewPdfDocument>;
  destroy(): Promise<void>;
}

let shared: { engine: LocalEngine; users: number } | undefined;

function acquireEngine() {
  const owner = (shared ??= {
    engine: localEngine({
      worker: workerUrl,
      wasmUrl,
      defaultFallbackFonts: false,
      encoderWorker: false,
    }),
    users: 0,
  });
  owner.users += 1;
  return owner;
}

async function releaseEngine(owner: NonNullable<typeof shared>) {
  owner.users -= 1;
  if (owner.users === 0) {
    if (shared === owner) shared = undefined;
    await owner.engine.destroy();
  }
}

/** Start local worker/WASM initialization while pdfmake generates the PDF.
 * The caller releases its lease after opening a document, or on cancellation. */
export function warmPreviewPdf(): () => Promise<void> {
  const owner = acquireEngine();
  owner.engine.warmup();
  let release: Promise<void> | undefined;
  return () => (release ??= releaseEngine(owner));
}

/** Only PDF bytes cross the local worker boundary. No document URL, cloud
 * engine, remote fonts or encoded-image service is involved. */
export function openPreviewPdf(bytes: Uint8Array): PreviewPdfTask {
  const owner = acquireEngine();
  const opening = owner.engine.open({ kind: "bytes", bytes });
  let document: LocalDocumentHandle | undefined;
  let disposed = false;
  let destruction: Promise<void> | undefined;
  const renders = new Set<PdfRenderTask>();
  const promise = opening.then(async (opened): Promise<PreviewPdfDocument> => {
    document = opened;
    const { pages } = await opened.pages.list();
    if (disposed) throw new DOMException("PDF loading cancelled", "AbortError");
    return previewDocument(opened, pages, renders, () => disposed);
  });
  return {
    promise,
    destroy() {
      if (destruction) return destruction;
      disposed = true;
      opening.abort();
      for (const task of renders) task.cancel();
      destruction = (async () => {
        try {
          await promise.catch(() => undefined);
          await Promise.allSettled([...renders].map((task) => task.promise));
          await document?.close();
        } finally {
          await releaseEngine(owner);
        }
      })();
      return destruction;
    },
  };
}

function paintRaster(canvas: HTMLCanvasElement, pixels: PageRenderRaster) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("PDF canvas is unavailable");
  const source = new Uint8ClampedArray(pixels.data);
  const data = new Uint8ClampedArray(pixels.width * pixels.height * 4);
  for (let row = 0; row < pixels.height; row++) {
    data.set(
      source.subarray(row * pixels.stride, row * pixels.stride + pixels.width * 4),
      row * pixels.width * 4,
    );
  }
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  context.putImageData(new ImageData(data, pixels.width, pixels.height), 0, 0);
}

function createRasterTask(
  page: ReturnType<LocalDocumentHandle["page"]>,
  canvas: HTMLCanvasElement,
  width: number,
  isDisposed: () => boolean,
): PdfRenderTask {
  let cancelled = false;
  const raster = page.render.raw({
    viewport: { kind: "width", width },
    background: "white",
    maxOutputPixels: 16_000_000,
  });
  const task: PdfRenderTask = {
    promise: raster.then((pixels) => {
      if (cancelled || isDisposed()) return;
      paintRaster(canvas, pixels);
    }),
    cancel() {
      cancelled = true;
      raster.abort();
    },
  };
  return task;
}

function previewDocument(
  opened: LocalDocumentHandle,
  pages: Awaited<ReturnType<LocalDocumentHandle["pages"]["list"]>>["pages"],
  renders: Set<PdfRenderTask>,
  isDisposed: () => boolean,
): PreviewPdfDocument {
  return {
    pageCount: pages.length,
    renderPage({ canvas, pageNumber, width }) {
      if (isDisposed()) throw new Error("PDF document is closed");
      const page = pages[pageNumber - 1];
      if (!page) throw new Error("PDF page is unavailable");
      const task = createRasterTask(opened.page(page.ref), canvas, width, isDisposed);
      renders.add(task);
      void task.promise.then(
        () => renders.delete(task),
        () => renders.delete(task),
      );
      return task;
    },
  };
}
