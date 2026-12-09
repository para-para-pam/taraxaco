import { useLayoutEffect, useRef, useState } from "react";
import { getPreviewPageRange } from "@/features/preview/utils/pdf-preview-page-range";

export const PAGE_GAP_PX = 16;
const PAGE_OVERSCAN = 1;

export function useVisiblePdfPages(
  scrollElement: HTMLDivElement | null,
  displayScale: number,
  pageHeightPx: number,
  pageCount: number,
  message: string | null,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const virtualScale = Math.max(displayScale, Number.EPSILON);
  const geometry = usePdfViewportGeometry(
    hostRef,
    scrollElement,
    virtualScale,
    pageHeightPx,
    pageCount,
    message,
  );

  const scrollMargin = geometry?.scrollMargin ?? 0;

  // PDF pages have a uniform size, so the visible range needs no mutable
  // virtualizer instance (which would be incompatible with React Compiler).
  const visibleRange = getPreviewPageRange(
    pageCount,
    pageHeightPx * virtualScale,
    PAGE_GAP_PX * virtualScale,
    (geometry?.scrollTop ?? 0) - scrollMargin,
    geometry?.height ?? 0,
    0,
  );
  const hasViewport = viewportIsMeasured(geometry, scrollElement);
  const visiblePageIndexes = hasViewport ? pageIndexes(visibleRange.start, visibleRange.end) : [];
  const pageIndexesToMount = hasViewport
    ? pageIndexes(
        Math.max(0, visibleRange.start - PAGE_OVERSCAN),
        Math.min(pageCount, visibleRange.end + PAGE_OVERSCAN),
      )
    : [];
  return { hostRef, visiblePageIndexes, pageIndexesToMount };
}

function viewportIsMeasured(
  geometry: ViewportGeometry | null,
  scrollElement: HTMLDivElement | null,
) {
  return geometry !== null && geometry.height > 0 && scrollElement !== null;
}

function pageIndexes(start: number, end: number) {
  return Array.from({ length: end - start }, (_, index) => start + index);
}

function usePdfViewportGeometry(
  hostRef: import("react").RefObject<HTMLDivElement | null>,
  scrollElement: HTMLDivElement | null,
  virtualScale: number,
  pageHeightPx: number,
  pageCount: number,
  message: string | null,
) {
  const [geometry, setGeometry] = useState<{
    scrollMargin: number;
    scrollTop: number;
    width: number;
    height: number;
  } | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !scrollElement) return;

    const measure = () => measureViewport(host, scrollElement, setGeometry);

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
  }, [hostRef, scrollElement, virtualScale, pageHeightPx, pageCount, message]);

  return geometry;
}

type ViewportGeometry = { scrollMargin: number; scrollTop: number; width: number; height: number };
function measureViewport(
  host: HTMLDivElement,
  scrollElement: HTMLDivElement,
  setGeometry: import("react").Dispatch<import("react").SetStateAction<ViewportGeometry | null>>,
) {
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
}
