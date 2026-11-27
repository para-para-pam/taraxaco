import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./use-debounced-value";

afterEach(() => {
  vi.useRealTimers();
});

describe("useDebouncedValue", () => {
  it("publishes only the last value after rapid changes settle", async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ scale }) => useDebouncedValue(scale, 160), {
      initialProps: { scale: 0.9 },
    });

    rerender({ scale: 0.7 });
    rerender({ scale: 0.5 });
    rerender({ scale: 0.4 });

    await act(async () => vi.advanceTimersByTimeAsync(159));
    expect(result.current).toBe(0.9);

    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(result.current).toBe(0.4);
  });
});
