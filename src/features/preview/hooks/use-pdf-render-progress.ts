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
  input: PdfRenderProgressInput,
  onReady: (markdown: string) => void,
  onError: (text: string) => void,
) {
  const { onUpdatingChange } = input;
  const {
    latestRenderKeyRef,
    visiblePageIndexesRef,
    pendingRenderKeyRef,
    renderedPageNumbersRef,
    isCurrentRender,
  } = usePdfRenderTracking(input);
  const handlePageRendered = usePdfPageCompletion(
    { latestRenderKeyRef, visiblePageIndexesRef, pendingRenderKeyRef, renderedPageNumbersRef },
    onReady,
    onUpdatingChange,
  );
  const handlePageRenderError = usePdfPageError(
    latestRenderKeyRef,
    pendingRenderKeyRef,
    onError,
    onUpdatingChange,
  );

  return { visiblePageIndexesRef, isCurrentRender, handlePageRendered, handlePageRenderError };
}

function usePdfRenderTracking(input: PdfRenderProgressInput) {
  const { latestRenderKeyRef, isCurrentRender } = useCurrentRender(input.renderKey);
  const visiblePageIndexesRef = useRef<number[]>([]);
  const pendingRenderKeyRef = useRef<object | null>(null);
  const renderedPageNumbersRef = useRef(new Set<number>());

  useEffect(() => {
    renderedPageNumbersRef.current.clear();
    pendingRenderKeyRef.current = input.markdown.trim() ? input.renderKey : null;
  }, [
    input.emptyMessage,
    input.markdown,
    input.margins,
    input.onContentHeightChange,
    input.onPdfBlob,
    input.onUpdatingChange,
    input.orientation,
    input.paperSize,
    input.renderKey,
    input.styles,
    input.startH2OnNewPage,
  ]);

  return {
    latestRenderKeyRef,
    visiblePageIndexesRef,
    pendingRenderKeyRef,
    renderedPageNumbersRef,
    isCurrentRender,
  };
}

function usePdfPageError(
  latestRenderKeyRef: import("react").RefObject<object>,
  pendingRenderKeyRef: import("react").RefObject<object | null>,
  onError: (text: string) => void,
  onUpdatingChange: (updating: boolean) => void,
) {
  const handlePageRenderError = useCallback(
    (failedRenderKey: object, pageNumber: number) => {
      if (latestRenderKeyRef.current !== failedRenderKey) {
        return;
      }
      pendingRenderKeyRef.current = null;
      onError(`Could not render page ${pageNumber}.`);
      onUpdatingChange(false);
    },
    [latestRenderKeyRef, pendingRenderKeyRef, onUpdatingChange, onError],
  );

  return handlePageRenderError;
}

function useCurrentRender(renderKey: object) {
  const latestRenderKeyRef = useRef(renderKey);
  useLayoutEffect(() => {
    latestRenderKeyRef.current = renderKey;
  }, [renderKey]);
  const isCurrentRender = useCallback(
    (candidateRenderKey: object) => latestRenderKeyRef.current === candidateRenderKey,
    [],
  );

  return { latestRenderKeyRef, isCurrentRender };
}

type PdfCompletionTracking = Pick<
  ReturnType<typeof usePdfRenderTracking>,
  "latestRenderKeyRef" | "visiblePageIndexesRef" | "pendingRenderKeyRef" | "renderedPageNumbersRef"
>;
function usePdfPageCompletion(
  {
    latestRenderKeyRef,
    visiblePageIndexesRef,
    pendingRenderKeyRef,
    renderedPageNumbersRef,
  }: PdfCompletionTracking,
  onReady: (markdown: string) => void,
  onUpdatingChange: (updating: boolean) => void,
) {
  const handlePageRendered = useCallback(
    (completedRenderKey: object, markdownContent: string, pageNumber: number) => {
      if (
        latestRenderKeyRef.current !== completedRenderKey ||
        pendingRenderKeyRef.current !== completedRenderKey
      )
        return;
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
    [
      latestRenderKeyRef,
      pendingRenderKeyRef,
      renderedPageNumbersRef,
      visiblePageIndexesRef,
      onUpdatingChange,
      onReady,
    ],
  );

  return handlePageRendered;
}
