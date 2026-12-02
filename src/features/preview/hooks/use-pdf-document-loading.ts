import { useEffect, useRef } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { processDocument } from "@/lib/processing/document-processing-client";
import type { ParsedDocument } from "@/lib/markdown/parsed-document";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import { PAGE_GAP_PX } from "./use-visible-pdf-pages";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedPdfDocument {
  pdf: PDFDocumentProxy;
  loadingTask: PDFDocumentLoadingTask;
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
  const {
    markdown,
    paperSize,
    orientation,
    startH2OnNewPage,
    margins,
    styles,
    renderKey,
    emptyMessage,
    onPdfBlob,
    onUpdatingChange,
    onContentHeightChange,
  } = request;
  const displayedLoadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const hasPreviewRef = useRef(false);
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
    const controller = new AbortController();
    let loadingTask: PDFDocumentLoadingTask | null = null;

    if (!markdown.trim()) {
      onContentHeightChange(0);
      onPdfBlob(null, renderKey);
      onUpdatingChange(false);
      return;
    }

    onUpdatingChange(true);

    const isCancelled = () => cancelled;
    void loadPdf(
      {
        markdown,
        paperSize,
        orientation,
        startH2OnNewPage,
        margins,
        styles,
        renderKey,
        emptyMessage,
        onPdfBlob,
        onUpdatingChange,
        onContentHeightChange,
      },
      {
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
      },
    );

    return () => {
      cancelled = true;
      controller.abort();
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
    onLoaded,
    onError,
  ]);

  useEffect(
    () => () => {
      const loadingTask = displayedLoadingTaskRef.current;
      displayedLoadingTaskRef.current = null;
      void loadingTask?.destroy();
    },
    [],
  );
}

async function loadPdf(
  {
    markdown,
    paperSize,
    orientation,
    startH2OnNewPage,
    margins,
    styles,
    renderKey,
    onPdfBlob,
    onUpdatingChange,
    onContentHeightChange,
  }: LoadingRequest,
  {
    signal,
    isCancelled,
    onLoadingTask,
    onLoaded,
    onError,
  }: {
    signal: AbortSignal;
    isCancelled: () => boolean;
    onLoadingTask: (task: PDFDocumentLoadingTask) => void;
    onLoaded: (preview: RenderedPdfDocument) => void;
    onError: (text: string) => void;
  },
) {
  try {
    const { blob, document } = await processDocument(
      {
        markdown,
        paperSize,
        orientation,
        startH2OnNewPage,
        margins,
        styles,
      },
      signal,
    );
    if (isCancelled()) {
      return;
    }

    const data = new Uint8Array(await blob.arrayBuffer());
    if (isCancelled()) {
      return;
    }

    const nextLoadingTask = getDocument({
      data,
      disableWorkerRendering: true,
    });
    onLoadingTask(nextLoadingTask);
    const nextPdf = await nextLoadingTask.promise;
    if (isCancelled()) {
      return;
    }

    const nextPageSize = getPaperDimensionsPx(paperSize, orientation);
    onLoaded({
      pdf: nextPdf,
      loadingTask: nextLoadingTask,
      markdown,
      document,
      renderKey,
      pageWidthPx: nextPageSize.widthPx,
      pageHeightPx: nextPageSize.heightPx,
    });
    onPdfBlob(blob, renderKey);
    onContentHeightChange(
      nextPdf.numPages * nextPageSize.heightPx + Math.max(0, nextPdf.numPages - 1) * PAGE_GAP_PX,
    );
  } catch (error) {
    if (isCancelled()) {
      return;
    }
    const text = error instanceof Error ? error.message : "Could not render the preview.";
    onPdfBlob(null, renderKey);
    onUpdatingChange(false);
    onError(text);
  }
}
