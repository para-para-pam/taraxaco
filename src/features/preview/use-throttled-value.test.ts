import { act, renderHook } from "@testing-library/react";
import { createElement, Suspense } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useThrottledValue } from "./use-throttled-value";

describe("useThrottledValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the first value immediately", () => {
    const { result } = renderHook(() => useThrottledValue("hello", 400));

    expect(result.current).toBe("hello");
  });

  it("does not publish a value from a suspended render", () => {
    const pending = new Promise<void>(() => {});
    const { result, rerender } = renderHook(
      ({ value, suspend }) => {
        const throttled = useThrottledValue(value, 400);
        if (suspend) throw pending;
        return throttled;
      },
      {
        initialProps: { value: "a", suspend: false },
        wrapper: ({ children }) => createElement(Suspense, { fallback: null }, children),
      },
    );

    rerender({ value: "b", suspend: false });
    rerender({ value: "uncommitted", suspend: true });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    rerender({ value: "b", suspend: false });

    expect(result.current).toBe("b");
  });

  it("holds a change until the interval elapses", () => {
    const { result, rerender } = renderHook(({ value }) => useThrottledValue(value, 400), {
      initialProps: { value: "hello" },
    });

    rerender({ value: "hello!" });

    expect(result.current).toBe("hello");
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(result.current).toBe("hello");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("hello!");
  });

  it("keeps the deadline when a newer value arrives", () => {
    const { result, rerender } = renderHook(({ value }) => useThrottledValue(value, 400), {
      initialProps: { value: "a" },
    });

    rerender({ value: "b" });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ value: "c" });
    act(() => {
      vi.advanceTimersByTime(199);
    });
    expect(result.current).toBe("a");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("c");
  });

  it("publishes again on the next interval while edits continue", () => {
    const { result, rerender } = renderHook(({ value }) => useThrottledValue(value, 400), {
      initialProps: { value: "a" },
    });

    rerender({ value: "b" });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(result.current).toBe("b");

    rerender({ value: "c" });
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(result.current).toBe("b");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("c");
  });
});
