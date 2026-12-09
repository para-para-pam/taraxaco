import { useEffect, useRef, useState } from "react";

export function useThrottledValue<T>(
  value: T,
  intervalMs: number,
  mode: "throttle" | "debounce" = "throttle",
): T {
  const [throttled, setThrottled] = useState(value);
  const lastEmitRef = useRef(0);
  const deadlineRef = useRef<number | null>(null);

  useEffect(() => {
    lastEmitRef.current = Date.now();
    deadlineRef.current = null;
  }, []);

  useEffect(() => {
    if (Object.is(value, throttled) && deadlineRef.current === null) return;

    // Replacing a committed value keeps the existing deadline, rather than
    // debouncing continuous edits or changing an already scheduled interval.
    if (mode === "debounce") {
      deadlineRef.current = Date.now() + intervalMs;
    } else if (deadlineRef.current === null) {
      deadlineRef.current = Math.max(lastEmitRef.current + intervalMs, Date.now());
    }
    const timeout = window.setTimeout(
      () => {
        deadlineRef.current = null;
        lastEmitRef.current = Date.now();
        setThrottled(value);
      },
      Math.max(deadlineRef.current - Date.now(), 0),
    );

    return () => window.clearTimeout(timeout);
  }, [intervalMs, mode, throttled, value]);

  return throttled;
}
