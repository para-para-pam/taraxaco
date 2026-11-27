import { useEffect, useRef, useState } from "react";

export function useThrottledValue<T>(value: T, intervalMs: number): T {
  const [throttled, setThrottled] = useState(value);
  const latestRef = useRef(value);
  const timeoutRef = useRef<number | null>(null);
  const lastEmitRef = useRef(0);

  useEffect(() => {
    lastEmitRef.current = Date.now();
    return () => {
      if (timeoutRef.current != null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    latestRef.current = value;
    if (Object.is(value, throttled) || timeoutRef.current != null) {
      return;
    }

    const elapsed = Date.now() - lastEmitRef.current;
    const wait = Math.max(intervalMs - elapsed, 0);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      lastEmitRef.current = Date.now();
      setThrottled(latestRef.current);
    }, wait);
  }, [intervalMs, throttled, value]);

  return throttled;
}
