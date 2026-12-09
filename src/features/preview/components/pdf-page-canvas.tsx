import { useEffect, useMemo, useRef, useState } from "react";
import type { PreviewPdfDocument, PdfRenderTask } from "@/lib/pdf/pdf-preview-engine";
import { getPreviewPixelRatio } from "@/features/preview/utils/pdf-preview-raster";

interface PdfPageCanvasProps {
  pdf: PreviewPdfDocument;
  pageNumber: number;
  pageWidthPx: number;
  pageHeightPx: number;
  rasterScale: number;
  renderKey: object;
  markdown: string;
  isCurrentRender: (renderKey: object) => boolean;
  onRendered: (renderKey: object, markdownContent: string, pageNumber: number) => void;
  onRenderError: (renderKey: object, pageNumber: number) => void;
  renderEnabled?: boolean;
  onDiscarded?: (renderKey: object, pageNumber: number) => void;
}

export function PdfPageCanvas(props: PdfPageCanvasProps) {
  const buffers = usePdfCanvasBuffers();
  const { canvasContainerRef, firstCanvasRef, secondCanvasRef, activeCanvasIndex } = buffers;
  usePdfPageRender(props, buffers);
  usePdfPageLifetime(props);

  return (
    <div
      ref={canvasContainerRef}
      className="pdf-page-slot relative bg-white shadow-md outline outline-[#e17100]/40"
      style={{ width: props.pageWidthPx, height: props.pageHeightPx }}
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

function usePdfPageLifetime({
  pdf,
  renderKey,
  pageNumber,
  rasterScale,
  onDiscarded,
}: PdfPageCanvasProps) {
  useEffect(
    () => () => onDiscarded?.(renderKey, pageNumber),
    [pdf, renderKey, pageNumber, rasterScale, onDiscarded],
  );
}

function usePdfPageRender(input: PdfPageCanvasProps, buffers: CanvasBuffers) {
  const stableInput = usePageRenderInput(input);
  const stableBuffers = useRenderBuffers(buffers);
  useEffect(
    () =>
      stableInput.renderEnabled === false ? undefined : startPageRender(stableInput, stableBuffers),
    [stableInput, stableBuffers, buffers.contextRevision],
  );
}

function usePageRenderInput(input: PdfPageCanvasProps) {
  return useMemo(
    () => ({
      pdf: input.pdf,
      pageNumber: input.pageNumber,
      pageWidthPx: input.pageWidthPx,
      pageHeightPx: input.pageHeightPx,
      rasterScale: input.rasterScale,
      renderKey: input.renderKey,
      markdown: input.markdown,
      isCurrentRender: input.isCurrentRender,
      onRendered: input.onRendered,
      onRenderError: input.onRenderError,
      renderEnabled: input.renderEnabled,
    }),
    [
      input.pdf,
      input.pageNumber,
      input.pageWidthPx,
      input.pageHeightPx,
      input.rasterScale,
      input.renderKey,
      input.markdown,
      input.isCurrentRender,
      input.onRendered,
      input.onRenderError,
      input.renderEnabled,
    ],
  );
}
function useRenderBuffers(buffers: CanvasBuffers): RenderBuffers {
  return useMemo(
    () => ({
      firstCanvasRef: buffers.firstCanvasRef,
      secondCanvasRef: buffers.secondCanvasRef,
      activeCanvasIndexRef: buffers.activeCanvasIndexRef,
      pendingCanvasRenderRef: buffers.pendingCanvasRenderRef,
      setActiveCanvasIndex: buffers.setActiveCanvasIndex,
      lostCanvasesRef: buffers.lostCanvasesRef,
      contextGenerationsRef: buffers.contextGenerationsRef,
    }),
    [
      buffers.firstCanvasRef,
      buffers.secondCanvasRef,
      buffers.activeCanvasIndexRef,
      buffers.pendingCanvasRenderRef,
      buffers.setActiveCanvasIndex,
      buffers.lostCanvasesRef,
      buffers.contextGenerationsRef,
    ],
  );
}

type CanvasBuffers = ReturnType<typeof usePdfCanvasBuffers>;
type RenderBuffers = Pick<
  CanvasBuffers,
  | "firstCanvasRef"
  | "secondCanvasRef"
  | "activeCanvasIndexRef"
  | "pendingCanvasRenderRef"
  | "setActiveCanvasIndex"
  | "lostCanvasesRef"
  | "contextGenerationsRef"
>;

function startPageRender(input: PdfPageCanvasProps, buffers: RenderBuffers) {
  const lostCanvases = buffers.lostCanvasesRef.current;
  const previousRenderSettlement = buffers.pendingCanvasRenderRef.current;
  const targetIndex = buffers.activeCanvasIndexRef.current === 0 ? 1 : 0;
  const targetCanvas =
    targetIndex === 0 ? buffers.firstCanvasRef.current : buffers.secondCanvasRef.current;
  if (!targetCanvas) return;
  const renderCanvas = targetCanvas;
  const contextGeneration = buffers.contextGenerationsRef.current[targetIndex];

  let cancelled = false;
  let completed = false;
  let renderTask: PdfRenderTask | null = null;

  const isRenderValid = () =>
    !cancelled && contextGeneration === buffers.contextGenerationsRef.current[targetIndex];

  async function renderPage() {
    await previousRenderSettlement;
    if (cancelled || lostCanvases.has(renderCanvas)) {
      return;
    }
    renderTask = renderPdfCanvas(input, renderCanvas);
    await renderTask.promise;
    if (isRenderValid()) {
      completed = true;
      publishCanvas(input, buffers, targetIndex, renderCanvas);
    }
  }

  void renderPage().catch(() => {
    if (isRenderValid()) {
      input.onRenderError(input.renderKey, input.pageNumber);
    }
  });

  return () => {
    cancelled = true;
    retireCanvasRender(
      { completed, renderTask, renderCanvas, previousRenderSettlement },
      buffers.pendingCanvasRenderRef,
    );
  };
}

function retireCanvasRender(
  { completed, renderTask, renderCanvas, previousRenderSettlement }: RetireCanvasRenderProps,
  pendingCanvasRenderRef: CanvasBuffers["pendingCanvasRenderRef"],
) {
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
}

function usePdfCanvasBuffers() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const firstCanvasRef = useRef<HTMLCanvasElement>(null);
  const secondCanvasRef = useRef<HTMLCanvasElement>(null);
  const activeCanvasIndexRef = useRef(-1);
  const pendingCanvasRenderRef = useRef<Promise<void> | null>(null);
  const [activeCanvasIndex, setActiveCanvasIndex] = useState(-1);
  const lostCanvasesRef = useRef(new Set<HTMLCanvasElement>());
  const contextGenerationsRef = useRef([0, 0]);
  const [contextRevision, setContextRevision] = useState(0);

  useCanvasContextEvents(
    canvasContainerRef,
    firstCanvasRef,
    secondCanvasRef,
    lostCanvasesRef,
    contextGenerationsRef,
    activeCanvasIndexRef,
    setActiveCanvasIndex,
    setContextRevision,
  );

  useInactiveCanvasRelease(firstCanvasRef, secondCanvasRef, activeCanvasIndex);

  return {
    canvasContainerRef,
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

function useInactiveCanvasRelease(
  firstCanvasRef: import("react").RefObject<HTMLCanvasElement | null>,
  secondCanvasRef: import("react").RefObject<HTMLCanvasElement | null>,
  activeCanvasIndex: number,
) {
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
  }, [firstCanvasRef, secondCanvasRef, activeCanvasIndex]);
}

type RetireCanvasRenderProps = {
  completed: boolean;
  renderTask: PdfRenderTask | null;
  renderCanvas: HTMLCanvasElement;
  previousRenderSettlement: Promise<void> | null;
};

function useCanvasContextEvents(
  canvasContainerRef: CanvasBuffers["canvasContainerRef"],
  firstCanvasRef: CanvasBuffers["firstCanvasRef"],
  secondCanvasRef: CanvasBuffers["secondCanvasRef"],
  lostCanvasesRef: CanvasBuffers["lostCanvasesRef"],
  contextGenerationsRef: CanvasBuffers["contextGenerationsRef"],
  activeCanvasIndexRef: CanvasBuffers["activeCanvasIndexRef"],
  setActiveCanvasIndex: CanvasBuffers["setActiveCanvasIndex"],
  setContextRevision: import("react").Dispatch<import("react").SetStateAction<number>>,
) {
  useEffect(
    () =>
      observeCanvasContexts({
        canvasContainerRef,
        firstCanvasRef,
        secondCanvasRef,
        lostCanvasesRef,
        contextGenerationsRef,
        activeCanvasIndexRef,
        setActiveCanvasIndex,
        setContextRevision,
      }),
    [
      canvasContainerRef,
      firstCanvasRef,
      secondCanvasRef,
      lostCanvasesRef,
      contextGenerationsRef,
      activeCanvasIndexRef,
      setActiveCanvasIndex,
      setContextRevision,
    ],
  );
}

function renderPdfCanvas(input: PdfPageCanvasProps, renderCanvas: HTMLCanvasElement) {
  const pixelRatio = getPreviewPixelRatio(window.devicePixelRatio || 1, input.rasterScale);
  renderCanvas.width = Math.max(1, Math.floor(input.pageWidthPx * pixelRatio));
  renderCanvas.height = Math.max(1, Math.floor(input.pageHeightPx * pixelRatio));
  renderCanvas.style.width = `${input.pageWidthPx}px`;
  renderCanvas.style.height = `${input.pageHeightPx}px`;
  return input.pdf.renderPage({
    canvas: renderCanvas,
    pageNumber: input.pageNumber,
    width: Math.max(1, Math.floor(input.pageWidthPx * pixelRatio)),
  });
}

function publishCanvas(
  input: PdfPageCanvasProps,
  buffers: RenderBuffers,
  targetIndex: number,
  renderCanvas: HTMLCanvasElement,
) {
  if (input.isCurrentRender(input.renderKey)) {
    buffers.activeCanvasIndexRef.current = targetIndex;
    buffers.setActiveCanvasIndex(targetIndex);
    input.onRendered(input.renderKey, input.markdown, input.pageNumber);
  } else {
    renderCanvas.width = 0;
    renderCanvas.height = 0;
  }
}

type CanvasContextState = Pick<
  CanvasBuffers,
  | "canvasContainerRef"
  | "firstCanvasRef"
  | "secondCanvasRef"
  | "lostCanvasesRef"
  | "contextGenerationsRef"
  | "activeCanvasIndexRef"
  | "setActiveCanvasIndex"
> & { setContextRevision: import("react").Dispatch<import("react").SetStateAction<number>> };
function observeCanvasContexts({
  canvasContainerRef,
  firstCanvasRef,
  secondCanvasRef,
  lostCanvasesRef,
  contextGenerationsRef,
  activeCanvasIndexRef,
  setActiveCanvasIndex,
  setContextRevision,
}: CanvasContextState) {
  const container = canvasContainerRef.current;
  if (!container) return;
  const canvases = [firstCanvasRef.current, secondCanvasRef.current];
  const handleContextLost = (event: Event) => {
    const canvas = event.target;
    if (!(canvas instanceof HTMLCanvasElement)) return;
    const index = canvases.indexOf(canvas);
    if (index < 0) return;
    lostCanvasesRef.current.add(canvas);
    contextGenerationsRef.current[index] += 1;
    if (activeCanvasIndexRef.current === index) {
      setActiveCanvasIndex(-1);
    }
  };
  const handleContextRestored = (event: Event) => {
    const canvas = event.target;
    if (!(canvas instanceof HTMLCanvasElement)) return;
    lostCanvasesRef.current.delete(canvas);
    // Restored 2D contexts have empty bitmaps; rasterize the PDF again.
    setContextRevision((revision) => revision + 1);
  };
  // Context events do not bubble; capture both buffers at their shared owner.
  container.addEventListener("contextlost", handleContextLost, true);
  container.addEventListener("contextrestored", handleContextRestored, true);
  return () => {
    container.removeEventListener("contextlost", handleContextLost, true);
    container.removeEventListener("contextrestored", handleContextRestored, true);
  };
}
