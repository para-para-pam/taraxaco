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

  it("returns the first value immediately", testReturnsTheFirstValueImmediately);

  it("waits for a quiet interval in debounce mode", testWaitsForAQuietInterval);

  it(
    "does not publish a value from a suspended render",
    testDoesNotPublishAValueFromASuspendedRender,
  );

  it("clears a pending update when unmounted", testClearsAPendingUpdateWhenUnmounted);

  it("holds a change until the interval elapses", testHoldsAChangeUntilTheIntervalElapses);

  it("keeps the deadline when a newer value arrives", testKeepsTheDeadlineWhenANewerValueArrives);

  it(
    "preserves a pending deadline when the interval changes",
    testPreservesAPendingDeadlineWhenTheIntervalChanges,
  );

  it(
    "keeps the cadence after an edit returns to the published value",
    testKeepsTheCadenceAfterAnEditReturnsToThePublishedValue,
  );

  it(
    "publishes again on the next interval while edits continue",
    testPublishesAgainOnTheNextIntervalWhileEditsContinue,
  );
});

function testReturnsTheFirstValueImmediately() {
  const { result } = renderHook(() => useThrottledValue("hello", 400));

  expect(result.current).toBe("hello");
}

function testDoesNotPublishAValueFromASuspendedRender() {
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
}

function testClearsAPendingUpdateWhenUnmounted() {
  const { rerender, unmount } = renderHook(({ value }) => useThrottledValue(value, 400), {
    initialProps: { value: "a" },
  });
  rerender({ value: "b" });
  expect(vi.getTimerCount()).toBe(1);

  unmount();

  expect(vi.getTimerCount()).toBe(0);
}

function testHoldsAChangeUntilTheIntervalElapses() {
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
}

function testKeepsTheDeadlineWhenANewerValueArrives() {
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
}

function testPreservesAPendingDeadlineWhenTheIntervalChanges() {
  const { result, rerender } = renderHook(
    ({ value, interval }) => useThrottledValue(value, interval),
    { initialProps: { value: "a", interval: 400 } },
  );
  rerender({ value: "b", interval: 400 });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  rerender({ value: "c", interval: 1000 });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  expect(result.current).toBe("c");

  rerender({ value: "d", interval: 1000 });
  act(() => {
    vi.advanceTimersByTime(999);
  });
  expect(result.current).toBe("c");
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(result.current).toBe("d");
}

function testKeepsTheCadenceAfterAnEditReturnsToThePublishedValue() {
  const { result, rerender } = renderHook(({ value }) => useThrottledValue(value, 400), {
    initialProps: { value: "a" },
  });
  rerender({ value: "b" });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  rerender({ value: "a" });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  rerender({ value: "c" });
  act(() => {
    vi.advanceTimersByTime(399);
  });
  expect(result.current).toBe("a");
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(result.current).toBe("c");
}

function testPublishesAgainOnTheNextIntervalWhileEditsContinue() {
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
}

function testWaitsForAQuietInterval() {
  const { result, rerender } = renderHook(
    ({ value }) => useThrottledValue(value, 750, "debounce"),
    { initialProps: { value: "initial" } },
  );
  for (const value of ["edit 1", "edit 2", "edit 3"]) {
    rerender({ value });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toBe("initial");
  }
  act(() => {
    vi.advanceTimersByTime(250);
  });
  expect(result.current).toBe("edit 3");
}
