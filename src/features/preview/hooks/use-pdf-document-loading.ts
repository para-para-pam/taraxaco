import { useEffect, useMemo, useRef } from "react";
import {
  openPreviewPdf,
  warmPreviewPdf,
  type PreviewPdfTask,
  type PreviewPdfDocument,
} from "@/lib/pdf/pdf-preview-engine";
import { processDocument } from "@/lib/processing/document-processing-client";
import type { ParsedDocument } from "@/lib/markdown/parsed-document";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import { PAGE_GAP_PX } from "./use-visible-pdf-pages";

export interface RenderedPdfDocument {
  pdf: PreviewPdfDocument;
  loadingTask: PreviewPdfTask;
  markdown: string;
  document: ParsedDocument;
  renderKey: object;
  pageWidthPx: number;
  pageHeightPx: number;
}

type LoadingRequest = Parameters<typeof processDocument>[0] & {
  renderKey: object;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
};

export function usePdfDocumentLoading(
  request: LoadingRequest,
  preview: RenderedPdfDocument | null,
  onLoaded: (preview: RenderedPdfDocument) => void,
  onError: (text: string) => void,
) {
  const stableRequest = useLoadingRequest(request);
  const { displayedLoadingTaskRef, hasPreviewRef } = useDisplayedPdfTask(preview);
  useEffect(
    () =>
      beginPdfLoading(stableRequest, { displayedLoadingTaskRef, hasPreviewRef }, onLoaded, onError),
    [stableRequest, displayedLoadingTaskRef, hasPreviewRef, onLoaded, onError],
  );
}

function useLoadingRequest(request: LoadingRequest) {
  return useMemo(
    () => ({
      markdown: request.markdown,
      paperSize: request.paperSize,
      orientation: request.orientation,
      startH2OnNewPage: request.startH2OnNewPage,
      margins: request.margins,
      styles: request.styles,
      renderKey: request.renderKey,
      emptyMessage: request.emptyMessage,
      onPdfBlob: request.onPdfBlob,
      onUpdatingChange: request.onUpdatingChange,
      onContentHeightChange: request.onContentHeightChange,
    }),
    [
      request.emptyMessage,
      request.markdown,
      request.margins,
      request.onContentHeightChange,
      request.onPdfBlob,
      request.onUpdatingChange,
      request.orientation,
      request.paperSize,
      request.renderKey,
      request.styles,
      request.startH2OnNewPage,
    ],
  );
}

function beginPdfLoading(
  request: LoadingRequest,
  { displayedLoadingTaskRef, hasPreviewRef }: ReturnType<typeof useDisplayedPdfTask>,
  onLoaded: (preview: RenderedPdfDocument) => void,
  onError: (text: string) => void,
) {
  const { markdown, renderKey, onContentHeightChange, onPdfBlob, onUpdatingChange } = request;
  const controller = new AbortController();
  let loadingTask: PreviewPdfTask | null = null;

  if (!markdown.trim()) {
    onContentHeightChange(0);
    onPdfBlob(null, renderKey);
    onUpdatingChange(false);
    return;
  }

  onUpdatingChange(true);

  const isCancelled = () => controller.signal.aborted;
  void loadPdf(request, {
    signal: controller.signal,
    isCancelled,
    onLoadingTask: (task) => {
      loadingTask = task;
    },
    onLoaded: (nextPreview) => {
      hasPreviewRef.current = true;
      onLoaded(nextPreview);
    },
    onError: (text) => {
      onError(text);
      if (!hasPreviewRef.current) onContentHeightChange(0);
    },
  });

  return () => {
    controller.abort();
    if (loadingTask && displayedLoadingTaskRef.current !== loadingTask) {
      void loadingTask.destroy().catch(() => undefined);
    }
  };
}

function useDisplayedPdfTask(preview: RenderedPdfDocument | null) {
  const displayedLoadingTaskRef = useRef<PreviewPdfTask | null>(null);
  const hasPreviewRef = useRef(false);
  useEffect(() => {
    const nextTask = preview?.loadingTask ?? null;
    const previousTask = displayedLoadingTaskRef.current;
    displayedLoadingTaskRef.current = nextTask;
    hasPreviewRef.current = preview !== null;
    if (previousTask && previousTask !== nextTask) {
      void previousTask.destroy().catch(() => undefined);
    }
  }, [preview]);
  useEffect(
    () => () => {
      const loadingTask = displayedLoadingTaskRef.current;
      displayedLoadingTaskRef.current = null;
      void loadingTask?.destroy().catch(() => undefined);
    },
    [],
  );
  return { displayedLoadingTaskRef, hasPreviewRef };
}

interface PdfLoadingCallbacks {
  signal: AbortSignal;
  isCancelled: () => boolean;
  onLoadingTask: (task: PreviewPdfTask) => void;
  onLoaded: (preview: RenderedPdfDocument) => void;
  onError: (text: string) => void;
}

type LoadedPdf = Awaited<ReturnType<typeof processDocument>> & {
  pdf: PreviewPdfDocument;
  loadingTask: PreviewPdfTask;
};

async function loadPdf(request: LoadingRequest, callbacks: PdfLoadingCallbacks) {
  const { signal, isCancelled, onLoadingTask, onError } = callbacks;
  let loadingTask: PreviewPdfTask | undefined;
  const releaseWarmup = warmPreviewPdf();
  const stopWarmup = () => {
    void releaseWarmup().catch(() => undefined);
  };
  signal.addEventListener("abort", stopWarmup, { once: true });
  try {
    const loaded = await generatePreviewPdf(request, callbacks, (task) => {
      loadingTask = task;
      stopWarmup();
      onLoadingTask(task);
    });
    if (!loaded) return;
    if (isCancelled()) {
      await loaded.loadingTask.destroy();
      return;
    }
    publishLoadedPdf(request, loaded, callbacks.onLoaded);
  } catch (error) {
    await loadingTask?.destroy().catch(() => undefined);
    if (isCancelled()) return;
    const text = error instanceof Error ? error.message : "Could not render the preview.";
    request.onPdfBlob(null, request.renderKey);
    request.onUpdatingChange(false);
    onError(text);
  } finally {
    signal.removeEventListener("abort", stopWarmup);
    stopWarmup();
  }
}

async function generatePreviewPdf(
  request: LoadingRequest,
  { signal, isCancelled }: PdfLoadingCallbacks,
  onOpening: (task: PreviewPdfTask) => void,
): Promise<LoadedPdf | undefined> {
  const { markdown, paperSize, orientation, startH2OnNewPage, margins, styles } = request;
  const result = await processDocument(
    { markdown, paperSize, orientation, startH2OnNewPage, margins, styles },
    signal,
  );
  if (isCancelled()) return;
  const data = new Uint8Array(await result.blob.arrayBuffer());
  if (isCancelled()) return;
  const loadingTask = openPreviewPdf(data);
  onOpening(loadingTask);
  const pdf = await loadingTask.promise;
  if (isCancelled()) {
    await loadingTask.destroy();
    return;
  }
  return { ...result, pdf, loadingTask };
}

function publishLoadedPdf(
  request: LoadingRequest,
  { pdf, loadingTask, blob, document }: LoadedPdf,
  onLoaded: PdfLoadingCallbacks["onLoaded"],
) {
  const { markdown, renderKey, paperSize, orientation } = request;
  const { widthPx, heightPx } = getPaperDimensionsPx(paperSize, orientation);
  onLoaded({
    pdf,
    loadingTask,
    markdown,
    document,
    renderKey,
    pageWidthPx: widthPx,
    pageHeightPx: heightPx,
  });
  request.onPdfBlob(blob, renderKey);
  request.onContentHeightChange(
    pdf.pageCount * heightPx + Math.max(0, pdf.pageCount - 1) * PAGE_GAP_PX,
  );
}
