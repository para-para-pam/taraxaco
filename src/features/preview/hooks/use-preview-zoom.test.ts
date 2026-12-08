import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  beforeEach(() => vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it(
    "tracks the current container, disconnects old observers, and resets when detached",
    testTracksTheCurrentContainerDisconnectsOldObserversAndResetsWhenDetached,
  );

  it(
    "coalesces resize notifications and publishes the latest width after delivery",
    testCoalescesResizeNotificationsAndPublishesTheLatestWidthAfterDelivery,
  );

  it("cancels a pending resize when unmounted", testCancelsAPendingResizeWhenUnmounted);
});

function mockResizeObservers() {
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
  return observers;
}

function testTracksTheCurrentContainerDisconnectsOldObserversAndResetsWhenDetached() {
  const observers = mockResizeObservers();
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
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(result.current.scale).toBeCloseTo(568 / result.current.paperWidthPx);

  act(() => {
    width = 600;
    observers[0]!.notify();
  });

  rerender({ element: replacement });
  expect(result.current.scale).toBeCloseTo(668 / result.current.paperWidthPx);
  expect(observers[0]!.disconnect).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);

  act(() => observers[1]!.notify());

  rerender({ element: null });
  expect(result.current.scale).toBeCloseTo(1 / result.current.paperWidthPx);
  expect(observers[1]!.disconnect).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
  unmount();
}

function testCoalescesResizeNotificationsAndPublishesTheLatestWidthAfterDelivery() {
  const observers = mockResizeObservers();
  const container = document.createElement("div");
  let width = 500;
  Object.defineProperty(container, "clientWidth", { get: () => width });
  const { result } = renderHook(() => usePreviewZoom("a4", "portrait", container));
  act(() => {
    width = 600;
    observers[0]!.notify();
    width = 650;
    observers[0]!.notify();
  });
  // Zoom must not write new layout during ResizeObserver delivery.
  expect(result.current.scale).toBeCloseTo(468 / result.current.paperWidthPx);
  expect(vi.getTimerCount()).toBe(1);
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(result.current.scale).toBeCloseTo(618 / result.current.paperWidthPx);
  expect(vi.getTimerCount()).toBe(0);
}

function testCancelsAPendingResizeWhenUnmounted() {
  const observers = mockResizeObservers();
  const container = document.createElement("div");
  const { unmount } = renderHook(() => usePreviewZoom("a4", "portrait", container));
  act(() => observers[0]!.notify());
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(observers[0]!.disconnect).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
}
