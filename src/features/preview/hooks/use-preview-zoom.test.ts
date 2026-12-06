import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computePreviewScale, usePreviewZoom } from "./use-preview-zoom";

describe("computePreviewScale", () => {
  it("fits the page within the container width minus padding", () => {
    // Paper 794px, container 500px, padding 32 → available 468 → scale ≈ 0.589
    expect(computePreviewScale("fit", 500, 794, 32)).toBeCloseTo(468 / 794, 5);
  });

  it("does not upscale past 100% in fit mode", () => {
    expect(computePreviewScale("fit", 2000, 794, 32)).toBe(1);
  });

  it("uses explicit zoom percentages", () => {
    expect(computePreviewScale(50, 800, 794)).toBe(0.5);
    expect(computePreviewScale(100, 800, 794)).toBe(1);
    expect(computePreviewScale(150, 800, 794)).toBe(1.5);
  });
});

describe("usePreviewZoom", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tracks the current container, disconnects old observers, and resets when detached", () => {
    const observers: ResizeObserverStub[] = [];
    class ResizeObserverStub {
      observe = vi.fn();
      disconnect = vi.fn();
      readonly notify: () => void;
      constructor(notify: () => void) {
        this.notify = notify;
        observers.push(this);
      }
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const container = document.createElement("div");
    let width = 500;
    Object.defineProperty(container, "clientWidth", { get: () => width });
    const replacement = document.createElement("div");
    Object.defineProperty(replacement, "clientWidth", { value: 700 });
    const { result, rerender, unmount } = renderHook(
      ({ element }) => usePreviewZoom("a4", "portrait", element),
      { initialProps: { element: container as HTMLElement | null } },
    );
    expect(result.current.scale).toBeCloseTo(468 / result.current.paperWidthPx);
    act(() => {
      width = 600;
      observers[0]!.notify();
    });
    expect(result.current.scale).toBeCloseTo(568 / result.current.paperWidthPx);

    rerender({ element: replacement });
    expect(result.current.scale).toBeCloseTo(668 / result.current.paperWidthPx);
    expect(observers[0]!.disconnect).toHaveBeenCalledOnce();

    rerender({ element: null });
    expect(result.current.scale).toBeCloseTo(1 / result.current.paperWidthPx);
    expect(observers[1]!.disconnect).toHaveBeenCalledOnce();
    unmount();
  });
});
