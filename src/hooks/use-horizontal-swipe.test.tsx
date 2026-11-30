import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useHorizontalSwipe } from "./use-horizontal-swipe";

function SwipeSurface(props: Parameters<typeof useHorizontalSwipe>[0]) {
  const handlers = useHorizontalSwipe(props);
  return <section aria-label="Swipe surface" {...handlers} />;
}

describe("useHorizontalSwipe", () => {
  it("reports left and right swipes using the configured minimum distance", () => {
    const onSwipe = vi.fn();
    render(<SwipeSurface minDistance={80} onSwipe={onSwipe} />);
    const surface = screen.getByRole("region");
    function swipe(x: number) {
      fireEvent.touchStart(surface, { changedTouches: [{ clientX: 100, clientY: 100 }] });
      fireEvent.touchEnd(surface, { changedTouches: [{ clientX: x, clientY: 105 }] });
    }

    swipe(30);
    expect(onSwipe).not.toHaveBeenCalled();
    swipe(20);
    expect(onSwipe).toHaveBeenLastCalledWith("left");
    swipe(180);
    expect(onSwipe).toHaveBeenLastCalledWith("right");
    expect(onSwipe).toHaveBeenCalledTimes(2);
  });

  it("discards cancelled gestures and gestures disabled before completion", () => {
    const onSwipe = vi.fn();
    const { rerender } = render(<SwipeSurface onSwipe={onSwipe} />);
    const surface = screen.getByRole("region");
    const start = { changedTouches: [{ clientX: 100, clientY: 100 }] };
    const end = { changedTouches: [{ clientX: 0, clientY: 100 }] };

    fireEvent.touchStart(surface, start);
    fireEvent.touchCancel(surface);
    fireEvent.touchEnd(surface, end);
    expect(onSwipe).not.toHaveBeenCalled();

    fireEvent.touchStart(surface, start);
    rerender(<SwipeSurface enabled={false} onSwipe={onSwipe} />);
    fireEvent.touchEnd(surface, end);
    expect(onSwipe).not.toHaveBeenCalled();
  });
});
