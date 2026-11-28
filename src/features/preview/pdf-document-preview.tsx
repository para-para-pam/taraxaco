import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getPreviewPageRange } from "./pdf-preview-page-range";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type RenderTask,
} from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/lib/document-types";
import { createDocumentPdfBlob } from "@/lib/pdf/download-document-pdf";
import { getPaperDimensionsPx } from "@/lib/paper";
import { getPreviewPixelRatio } from "./pdf-preview-raster";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PreviewStatus = "idle" | "loading" | "ready" | "error";

const PAGE_GAP_PX = 16;
const PAGE_OVERSCAN = 2;

interface PdfDocumentPreviewProps {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
  renderKey: object;
  scrollElement: HTMLDivElement | null;
  displayScale: number;
  rasterScale?: number;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
}

interface RenderedPdfDocument {
  pdf: PDFDocumentProxy;
  loadingTask: PDFDocumentLoadingTask;
  markdown: string;
  renderKey: object;
  pageWidthPx: number;
  pageHeightPx: number;
}

export function PdfDocumentPreview({
  markdown,
  paperSize,
  orientation,
  startH2OnNewPage = false,
  margins,
  styles,
  renderKey,
  scrollElement,
  displayScale,
  rasterScale = displayScale,
  emptyMessage,
  onPdfBlob,
  onUpdatingChange,
  onContentHeightChange,
}: PdfDocumentPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<RenderedPdfDocument | null>(null);
  const displayedLoadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const hasPreviewRef = useRef(false);
  const [status, setStatus] = useState<PreviewStatus>("idle");
  const [message, setMessage] = useState<string | null>(emptyMessage);
  const [isError, setIsError] = useState(false);
  const [displayedMarkdown, setDisplayedMarkdown] = useState<string | null>(null);
  const latestRenderKeyRef = useRef(renderKey);
  useLayoutEffect(() => {
    latestRenderKeyRef.current = renderKey;
  }, [renderKey]);
  const [requestedInput, setRequestedInput] = useState<Pick<
    PdfDocumentPreviewProps,
    | "renderKey"
    | "markdown"
    | "paperSize"
    | "orientation"
    | "margins"
    | "styles"
    | "emptyMessage"
    | "startH2OnNewPage"
  > | null>(null);

  // Reset request-dependent UI before committing children. Keep the previous
  // PDF visible while its replacement is generated, but clear it for empty input.
  if (
    requestedInput?.renderKey !== renderKey ||
    requestedInput.markdown !== markdown ||
    requestedInput.paperSize !== paperSize ||
    requestedInput.orientation !== orientation ||
    requestedInput.startH2OnNewPage !== startH2OnNewPage ||
    requestedInput.margins !== margins ||
    requestedInput.styles !== styles ||
    requestedInput.emptyMessage !== emptyMessage
  ) {
    setRequestedInput({
      renderKey,
      markdown,
      paperSize,
      orientation,
      startH2OnNewPage,
      margins,
      styles,
      emptyMessage,
    });
    setIsError(false);
    if (markdown.trim()) {
      setStatus("loading");
      setMessage(preview ? null : "Rendering preview…");
    } else {
      setPreview(null);
      setDisplayedMarkdown(null);
      setStatus("idle");
      setMessage(emptyMessage);
    }
  }
  const isCurrentRender = useCallback(
    (candidateRenderKey: object) => latestRenderKeyRef.current === candidateRenderKey,
    [],
  );
  const requestedPageSize = getPaperDimensionsPx(paperSize, orientation);
  const pageWidthPx = preview?.pageWidthPx ?? requestedPageSize.widthPx;
  const pageHeightPx = preview?.pageHeightPx ?? requestedPageSize.heightPx;
  const pageCount = preview?.pdf.numPages ?? 0;
  const virtualScale = Math.max(displayScale, Number.EPSILON);
  const [geometry, setGeometry] = useState<{
    scrollMargin: number;
    scrollTop: number;
    width: number;
    height: number;
  } | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !scrollElement) return;

    const measure = () => {
      const scrollMargin =
        host.getBoundingClientRect().top -
        scrollElement.getBoundingClientRect().top +
        scrollElement.scrollTop;
      const scrollTop = scrollElement.scrollTop;
      const width = scrollElement.clientWidth;
      const height = scrollElement.clientHeight;
      setGeometry((current) =>
        current?.scrollMargin === scrollMargin &&
        current.scrollTop === scrollTop &&
        current.width === width &&
        current.height === height
          ? current
          : { scrollMargin, scrollTop, width, height },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    observer.observe(scrollElement);
    const onScroll = () => {
      const scrollTop = scrollElement.scrollTop;
      setGeometry((current) =>
        current && current.scrollTop !== scrollTop ? { ...current, scrollTop } : current,
      );
    };
    scrollElement.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      scrollElement.removeEventListener("scroll", onScroll);
    };
  }, [scrollElement, virtualScale, pageHeightPx, pageCount, message]);

  const scrollMargin = geometry?.scrollMargin ?? 0;

  // PDF pages have a uniform size, so the visible range needs no mutable
  // virtualizer instance (which would be incompatible with React Compiler).
  const pageStride = pageHeightPx + PAGE_GAP_PX;
  const range = getPreviewPageRange(
    pageCount,
    pageHeightPx * virtualScale,
    PAGE_GAP_PX * virtualScale,
    (geometry?.scrollTop ?? 0) - scrollMargin,
    geometry?.height ?? 0,
    PAGE_OVERSCAN,
  );
  const visiblePageIndexes =
    geometry && scrollElement
      ? Array.from({ length: range.end - range.start }, (_, index) => range.start + index)
      : [];
  const visiblePageIndexesRef = useRef(visiblePageIndexes);
  useLayoutEffect(() => {
    visiblePageIndexesRef.current = visiblePageIndexes;
  });
  const pendingRenderKeyRef = useRef<object | null>(null);
  const renderedPageNumbersRef = useRef(new Set<number>());

  const handlePageRendered = useCallback(
    (completedRenderKey: object, markdownContent: string, pageNumber: number) => {
      if (latestRenderKeyRef.current !== completedRenderKey) {
        return;
      }
      if (pendingRenderKeyRef.current !== completedRenderKey) {
        return;
      }
      renderedPageNumbersRef.current.add(pageNumber);
      const renderedPages = visiblePageIndexesRef.current;
      if (
        renderedPages.length === 0 ||
        renderedPages.some((index) => !renderedPageNumbersRef.current.has(index + 1))
      ) {
        return;
      }
      pendingRenderKeyRef.current = null;
      setDisplayedMarkdown(markdownContent);
      setIsError(false);
      setStatus("ready");
      setMessage(null);
      onUpdatingChange(false);
    },
    [onUpdatingChange],
  );
  const handlePageRenderError = useCallback(
    (failedRenderKey: object, pageNumber: number) => {
      if (latestRenderKeyRef.current !== failedRenderKey) {
        return;
      }
      pendingRenderKeyRef.current = null;
      setIsError(true);
      setStatus("error");
      setMessage(`Could not render page ${pageNumber}.`);
      onUpdatingChange(false);
    },
    [onUpdatingChange],
  );

  useEffect(() => {
    const nextTask = preview?.loadingTask ?? null;
    const previousTask = displayedLoadingTaskRef.current;
    displayedLoadingTaskRef.current = nextTask;
    hasPreviewRef.current = preview !== null;
    if (previousTask && previousTask !== nextTask) {
      void previousTask.destroy();
    }
  }, [preview]);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    renderedPageNumbersRef.current.clear();
    pendingRenderKeyRef.current = markdown.trim() ? renderKey : null;

    if (!markdown.trim()) {
      onContentHeightChange(0);
      onPdfBlob(null, renderKey);
      onUpdatingChange(false);
      return;
    }

    onUpdatingChange(true);

    async function loadPdf() {
      try {
        const blob = await createDocumentPdfBlob({
          markdown,
          paperSize,
          orientation,
          startH2OnNewPage,
          margins,
          styles,
        });
        if (cancelled) {
          return;
        }

        const data = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) {
          return;
        }

        const nextLoadingTask = getDocument({
          data,
          disableWorkerRendering: true,
        });
        loadingTask = nextLoadingTask;
        const nextPdf = await nextLoadingTask.promise;
        if (cancelled) {
          return;
        }

        const nextPageSize = getPaperDimensionsPx(paperSize, orientation);
        hasPreviewRef.current = true;
        setPreview({
          pdf: nextPdf,
          loadingTask: nextLoadingTask,
          markdown,
          renderKey,
          pageWidthPx: nextPageSize.widthPx,
          pageHeightPx: nextPageSize.heightPx,
        });
        onPdfBlob(blob, renderKey);
        setIsError(false);
        onContentHeightChange(
          nextPdf.numPages * nextPageSize.heightPx +
            Math.max(0, nextPdf.numPages - 1) * PAGE_GAP_PX,
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        const text = error instanceof Error ? error.message : "Could not render the preview.";
        onPdfBlob(null, renderKey);
        onUpdatingChange(false);
        setIsError(true);
        setStatus("error");
        setMessage(text);
        if (!hasPreviewRef.current) {
          onContentHeightChange(0);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (loadingTask && displayedLoadingTaskRef.current !== loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [
    emptyMessage,
    markdown,
    margins,
    onContentHeightChange,
    onPdfBlob,
    onUpdatingChange,
    orientation,
    paperSize,
    renderKey,
    styles,
    startH2OnNewPage,
  ]);

  useEffect(
    () => () => {
      const loadingTask = displayedLoadingTaskRef.current;
      displayedLoadingTaskRef.current = null;
      void loadingTask?.destroy();
    },
    [],
  );

  return (
    <div data-preview-status={status} className="flex flex-col items-center">
      {message ? (
        <p
          role={isError ? "alert" : undefined}
          className={
            isError
              ? "max-w-sm px-6 py-4 text-center text-sm text-destructive"
              : "max-w-sm px-6 py-16 text-center text-sm text-muted-foreground"
          }
        >
          {message}
        </p>
      ) : null}
      <div
        ref={hostRef}
        aria-hidden="true"
        className="relative"
        style={{
          width: pageWidthPx,
          height: pageCount > 0 ? pageCount * pageStride - PAGE_GAP_PX : 0,
        }}
      >
        {preview
          ? visiblePageIndexes.map((index) => (
              <div
                key={index}
                className="absolute left-0"
                style={{
                  top: 0,
                  width: pageWidthPx,
                  height: pageHeightPx,
                  transform: `translateY(${index * pageStride}px)`,
                }}
              >
                <PdfPageCanvas
                  pdf={preview.pdf}
                  pageNumber={index + 1}
                  pageWidthPx={pageWidthPx}
                  pageHeightPx={pageHeightPx}
                  rasterScale={rasterScale}
                  renderKey={preview.renderKey}
                  markdown={preview.markdown}
                  isCurrentRender={isCurrentRender}
                  onRendered={handlePageRendered}
                  onRenderError={handlePageRenderError}
                />
              </div>
            ))
          : null}
      </div>
      {(displayedMarkdown ?? markdown).trim() ? (
        <AccessibleDocumentPreview markdown={displayedMarkdown ?? markdown} />
      ) : null}
    </div>
  );
}

function PdfPageCanvas({
  pdf,
  pageNumber,
  pageWidthPx,
  pageHeightPx,
  rasterScale,
  renderKey,
  markdown,
  isCurrentRender,
  onRendered,
  onRenderError,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  pageWidthPx: number;
  pageHeightPx: number;
  rasterScale: number;
  renderKey: object;
  markdown: string;
  isCurrentRender: (renderKey: object) => boolean;
  onRendered: (renderKey: object, markdownContent: string, pageNumber: number) => void;
  onRenderError: (renderKey: object, pageNumber: number) => void;
}) {
  const firstCanvasRef = useRef<HTMLCanvasElement>(null);
  const secondCanvasRef = useRef<HTMLCanvasElement>(null);
  const activeCanvasIndexRef = useRef(-1);
  const pendingCanvasRenderRef = useRef<Promise<void> | null>(null);
  const [activeCanvasIndex, setActiveCanvasIndex] = useState(-1);
  const lostCanvasesRef = useRef(new Set<HTMLCanvasElement>());
  const contextGenerationsRef = useRef([0, 0]);
  const [contextRevision, setContextRevision] = useState(0);

  useEffect(() => {
    const canvases = [firstCanvasRef.current, secondCanvasRef.current];
    const cleanups = canvases.map((canvas, index) => {
      if (!canvas) {
        return () => {};
      }
      const handleContextLost = () => {
        lostCanvasesRef.current.add(canvas);
        contextGenerationsRef.current[index] += 1;
        if (activeCanvasIndexRef.current === index) {
          setActiveCanvasIndex(-1);
        }
      };
      const handleContextRestored = () => {
        lostCanvasesRef.current.delete(canvas);
        // Restored 2D contexts have empty bitmaps; rasterize the PDF again.
        setContextRevision((revision) => revision + 1);
      };
      canvas.addEventListener("contextlost", handleContextLost);
      canvas.addEventListener("contextrestored", handleContextRestored);
      return () => {
        canvas.removeEventListener("contextlost", handleContextLost);
        canvas.removeEventListener("contextrestored", handleContextRestored);
      };
    });
    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  useEffect(() => {
    if (activeCanvasIndex < 0) {
      return;
    }
    const inactiveCanvas =
      activeCanvasIndex === 0 ? secondCanvasRef.current : firstCanvasRef.current;
    if (inactiveCanvas) {
      inactiveCanvas.width = 0;
      inactiveCanvas.height = 0;
    }
  }, [activeCanvasIndex]);

  useEffect(() => {
    const previousRenderSettlement = pendingCanvasRenderRef.current;
    const targetIndex = activeCanvasIndexRef.current === 0 ? 1 : 0;
    const targetCanvas = targetIndex === 0 ? firstCanvasRef.current : secondCanvasRef.current;
    if (!targetCanvas) {
      return;
    }
    const renderCanvas = targetCanvas;
    const contextGeneration = contextGenerationsRef.current[targetIndex];

    let cancelled = false;
    let completed = false;
    let renderTask: RenderTask | null = null;
    let pageProxy: Awaited<ReturnType<PDFDocumentProxy["getPage"]>> | null = null;

    async function renderPage() {
      try {
        await previousRenderSettlement;
        if (cancelled || lostCanvasesRef.current.has(renderCanvas)) {
          return;
        }
        const page = await pdf.getPage(pageNumber);
        pageProxy = page;
        if (cancelled) {
          return;
        }

        const unscaled = page.getViewport({ scale: 1 });
        const pixelRatio = getPreviewPixelRatio(window.devicePixelRatio || 1, rasterScale);
        const viewport = page.getViewport({
          scale: (pageWidthPx / unscaled.width) * pixelRatio,
        });
        renderCanvas.width = Math.floor(viewport.width);
        renderCanvas.height = Math.floor(viewport.height);
        renderCanvas.style.width = `${pageWidthPx}px`;
        renderCanvas.style.height = `${pageHeightPx}px`;
        renderTask = page.render({ canvas: renderCanvas, viewport });
        await renderTask.promise;
        if (!cancelled && contextGeneration === contextGenerationsRef.current[targetIndex]) {
          completed = true;
          if (isCurrentRender(renderKey)) {
            activeCanvasIndexRef.current = targetIndex;
            setActiveCanvasIndex(targetIndex);
            onRendered(renderKey, markdown, pageNumber);
          } else {
            renderCanvas.width = 0;
            renderCanvas.height = 0;
          }
        }
      } catch {
        if (!cancelled && contextGeneration === contextGenerationsRef.current[targetIndex]) {
          onRenderError(renderKey, pageNumber);
        }
      } finally {
        pageProxy?.cleanup();
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      if (!completed && renderTask) {
        renderTask.cancel();
        const renderSettlement = renderTask.promise
          .catch(() => undefined)
          .then(() => {
            renderCanvas.width = 0;
            renderCanvas.height = 0;
          });
        pendingCanvasRenderRef.current = renderSettlement;
        void renderSettlement.then(() => {
          if (pendingCanvasRenderRef.current === renderSettlement) {
            pendingCanvasRenderRef.current = null;
          }
        });
      } else if (!completed && !previousRenderSettlement) {
        renderCanvas.width = 0;
        renderCanvas.height = 0;
      }
    };
  }, [
    contextRevision,
    rasterScale,
    isCurrentRender,
    markdown,
    onRenderError,
    onRendered,
    pageHeightPx,
    pageNumber,
    pageWidthPx,
    pdf,
    renderKey,
  ]);

  return (
    <div
      className="pdf-page-slot relative bg-white shadow-md outline outline-[#e17100]/40"
      style={{ width: pageWidthPx, height: pageHeightPx }}
    >
      <canvas
        ref={firstCanvasRef}
        aria-hidden="true"
        data-active={activeCanvasIndex === 0}
        className="pdf-page absolute top-0 left-0"
        style={{ visibility: activeCanvasIndex === 0 ? "visible" : "hidden" }}
      />
      <canvas
        ref={secondCanvasRef}
        aria-hidden="true"
        data-active={activeCanvasIndex === 1}
        className="pdf-page absolute top-0 left-0"
        style={{ visibility: activeCanvasIndex === 1 ? "visible" : "hidden" }}
      />
    </div>
  );
}
