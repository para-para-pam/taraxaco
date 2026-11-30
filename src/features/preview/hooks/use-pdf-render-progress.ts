import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";

interface PdfRenderProgressInput {
  renderKey: object;
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
}

export function usePdfRenderProgress(
  {
    renderKey,
    markdown,
    paperSize,
    orientation,
    startH2OnNewPage,
    margins,
    styles,
    emptyMessage,
    onPdfBlob,
    onUpdatingChange,
    onContentHeightChange,
  }: PdfRenderProgressInput,
  onReady: (markdown: string) => void,
  onError: (text: string) => void,
) {
  const latestRenderKeyRef = useRef(renderKey);
  useLayoutEffect(() => {
    latestRenderKeyRef.current = renderKey;
  }, [renderKey]);
  const isCurrentRender = useCallback(
    (candidateRenderKey: object) => latestRenderKeyRef.current === candidateRenderKey,
    [],
  );
  const visiblePageIndexesRef = useRef<number[]>([]);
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
      onReady(markdownContent);
      onUpdatingChange(false);
    },
    [onUpdatingChange, onReady],
  );
  const handlePageRenderError = useCallback(
    (failedRenderKey: object, pageNumber: number) => {
      if (latestRenderKeyRef.current !== failedRenderKey) {
        return;
      }
      pendingRenderKeyRef.current = null;
      onError(`Could not render page ${pageNumber}.`);
      onUpdatingChange(false);
    },
    [onUpdatingChange, onError],
  );

  useEffect(() => {
    renderedPageNumbersRef.current.clear();
    pendingRenderKeyRef.current = markdown.trim() ? renderKey : null;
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

  return { visiblePageIndexesRef, isCurrentRender, handlePageRendered, handlePageRenderError };
}
