import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { getPreviewPixelRatio } from "@/features/preview/utils/pdf-preview-raster";

export function PdfPageCanvas({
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
  const {
    firstCanvasRef,
    secondCanvasRef,
    activeCanvasIndexRef,
    pendingCanvasRenderRef,
    activeCanvasIndex,
    setActiveCanvasIndex,
    lostCanvasesRef,
    contextGenerationsRef,
    contextRevision,
  } = usePdfCanvasBuffers();

  useEffect(() => {
    const lostCanvases = lostCanvasesRef.current;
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

    const isRenderValid = () =>
      !cancelled && contextGeneration === contextGenerationsRef.current[targetIndex];

    async function renderPage() {
      try {
        await previousRenderSettlement;
        if (cancelled || lostCanvases.has(renderCanvas)) {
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
        if (isRenderValid()) {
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
        if (isRenderValid()) {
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
    firstCanvasRef,
    secondCanvasRef,
    activeCanvasIndexRef,
    pendingCanvasRenderRef,
    setActiveCanvasIndex,
    lostCanvasesRef,
    contextGenerationsRef,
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

function usePdfCanvasBuffers() {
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

  return {
    firstCanvasRef,
    secondCanvasRef,
    activeCanvasIndexRef,
    pendingCanvasRenderRef,
    activeCanvasIndex,
    setActiveCanvasIndex,
    lostCanvasesRef,
    contextGenerationsRef,
    contextRevision,
  };
}
