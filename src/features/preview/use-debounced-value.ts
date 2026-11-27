import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs: number, initialValue: T = value): T {
  const [debouncedValue, setDebouncedValue] = useState(initialValue);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedValue(value), delayMs);
    return () => window.clearTimeout(timeout);
  }, [delayMs, value]);

  return debouncedValue;
}
