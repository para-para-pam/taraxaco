/** Returns a half-open page range, including overscan, in viewport pixels. */
export function getPreviewPageRange(
  pageCount: number,
  pageHeight: number,
  gap: number,
  scrollOffset: number,
  viewportHeight: number,
  overscan: number,
): { start: number; end: number } {
  if (pageCount === 0) return { start: 0, end: 0 };
  const stride = pageHeight + gap;
  const first = Math.max(0, Math.min(pageCount - 1, Math.floor(scrollOffset / stride)));
  const last = Math.max(first, Math.ceil((scrollOffset + viewportHeight) / stride) - 1);
  return {
    start: Math.max(0, first - overscan),
    end: Math.min(pageCount, last + overscan + 1),
  };
}
