import { useThrottledValue } from "./use-throttled-value";

export function useScheduledPreview<T extends { markdown: string }>(
  value: T,
  intervalMs: number,
): T {
  const large = isLargeDocument(value.markdown);
  const scheduled = useThrottledValue(
    value,
    large ? Math.max(intervalMs, 750) : intervalMs,
    large ? "debounce" : "throttle",
  );
  // Clearing should immediately cancel generation and release the preview.
  return value.markdown.trim() ? scheduled : value;
}

function isLargeDocument(markdown: string) {
  if (markdown.length >= 100_000) return true;
  let lines = 1;
  for (let index = 0; index < markdown.length; index++) {
    if (markdown.charCodeAt(index) === 10 && ++lines >= 2000) return true;
  }
  return false;
}
