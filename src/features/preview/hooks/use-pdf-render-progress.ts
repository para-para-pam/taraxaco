import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

interface PdfRenderProgressInput {
  renderKey: object;
  markdown: string;
  onUpdatingChange: (updating: boolean) => void;
}

export function usePdfRenderProgress(
  input: PdfRenderProgressInput,
  visiblePageIndexes: number[],
  rasterScale: number,
  onReady: (markdown: string) => void,
  onError: (text: string) => void,
) {
  const { renderKey, onUpdatingChange } = input;
  const isCurrentRender = useCurrentRender(renderKey);
  const { pageNumbers, handlePageRendered, handlePageDiscarded } = useRenderedPages(
    renderKey,
    rasterScale,
    isCurrentRender,
  );
  const isViewportReady =
    visiblePageIndexes.length > 0 &&
    visiblePageIndexes.every((index) => pageNumbers.has(index + 1));
  useReportReady(input, isViewportReady, onReady);
  const handlePageRenderError = useCallback(
    (failedKey: object, pageNumber: number) => {
      if (!isCurrentRender(failedKey)) return;
      onError(`Could not render page ${pageNumber}.`);
      onUpdatingChange(false);
    },
    [isCurrentRender, onError, onUpdatingChange],
  );
  return {
    isViewportReady,
    isCurrentRender,
    handlePageRendered,
    handlePageRenderError,
    handlePageDiscarded,
  };
}

function useRenderedPages(
  renderKey: object,
  rasterScale: number,
  isCurrentRender: (key: object) => boolean,
) {
  const [rendered, setRendered] = useState({
    renderKey,
    rasterScale,
    pageNumbers: new Set<number>(),
  });
  if (rendered.renderKey !== renderKey || rendered.rasterScale !== rasterScale) {
    setRendered({ renderKey, rasterScale, pageNumbers: new Set() });
  }
  const handlePageRendered = useCallback(
    (key: object, _markdown: string, pageNumber: number) => {
      if (!isCurrentRender(key)) return;
      setRendered((current) => {
        if (current.renderKey !== key || current.pageNumbers.has(pageNumber)) return current;
        return { ...current, pageNumbers: new Set([...current.pageNumbers, pageNumber]) };
      });
    },
    [isCurrentRender],
  );
  const handlePageDiscarded = useCallback((key: object, pageNumber: number) => {
    setRendered((current) => {
      if (current.renderKey !== key || !current.pageNumbers.has(pageNumber)) return current;
      return {
        ...current,
        pageNumbers: new Set([...current.pageNumbers].filter((page) => page !== pageNumber)),
      };
    });
  }, []);
  return { pageNumbers: rendered.pageNumbers, handlePageRendered, handlePageDiscarded };
}

function useReportReady(
  input: PdfRenderProgressInput,
  ready: boolean,
  onReady: (markdown: string) => void,
) {
  const reportedKey = useRef<object | null>(null);
  const { renderKey, markdown, onUpdatingChange } = input;
  useEffect(() => {
    if (!ready || reportedKey.current === renderKey) return;
    reportedKey.current = renderKey;
    onReady(markdown);
    onUpdatingChange(false);
  }, [ready, renderKey, markdown, onReady, onUpdatingChange]);
}

function useCurrentRender(renderKey: object) {
  const latestRenderKeyRef = useRef(renderKey);
  useLayoutEffect(() => {
    latestRenderKeyRef.current = renderKey;
  }, [renderKey]);
  return useCallback((candidate: object) => latestRenderKeyRef.current === candidate, []);
}
