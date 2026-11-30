import { useRef, type TouchEvent } from "react";

interface HorizontalSwipeOptions {
  onSwipe: (direction: "left" | "right") => void;
  enabled?: boolean;
  minDistance?: number;
  ignoreSelector?: string;
}

export function useHorizontalSwipe({
  onSwipe,
  enabled = true,
  minDistance = 48,
  ignoreSelector,
}: HorizontalSwipeOptions) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  function onTouchCancel() {
    touchStart.current = null;
  }

  function onTouchStart(event: TouchEvent<HTMLElement>) {
    onTouchCancel();
    if (
      !enabled ||
      (ignoreSelector && event.target instanceof Element && event.target.closest(ignoreSelector))
    ) {
      return;
    }
    const touch = event.changedTouches[0];
    if (touch) {
      touchStart.current = { x: touch.clientX, y: touch.clientY };
    }
  }

  function onTouchEnd(event: TouchEvent<HTMLElement>) {
    const start = touchStart.current;
    onTouchCancel();
    const touch = event.changedTouches[0];
    if (!enabled || !start || !touch) {
      return;
    }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < minDistance || Math.abs(deltaX) <= Math.abs(deltaY)) {
      return;
    }
    onSwipe(deltaX < 0 ? "left" : "right");
  }

  return { onTouchStart, onTouchEnd, onTouchCancel };
}
