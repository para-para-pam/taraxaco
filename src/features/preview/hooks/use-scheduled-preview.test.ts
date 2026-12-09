import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useScheduledPreview } from "./use-scheduled-preview";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it.each(["line\n".repeat(2000), "long paragraph ".repeat(8000)])(
  "coalesces sustained large-document edits and immediately clears pending work",
  (markdown) => {
    const initial = { markdown: "# Initial" };
    const { result, rerender } = renderHook(({ value }) => useScheduledPreview(value, 400), {
      initialProps: { value: initial },
    });
    for (const edit of ["a", "b", "c"]) {
      rerender({ value: { markdown: `${markdown}${edit}` } });
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(result.current).toBe(initial);
    }
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current.markdown).toBe(`${markdown}c`);
    rerender({ value: { markdown: `${markdown}d` } });
    rerender({ value: { markdown: "" } });
    expect(result.current.markdown).toBe("");
  },
);

it("keeps small documents updating during continuous typing", () => {
  const { result, rerender } = renderHook(({ value }) => useScheduledPreview(value, 400), {
    initialProps: { value: { markdown: "a" } },
  });
  rerender({ value: { markdown: "ab" } });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  rerender({ value: { markdown: "abc" } });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  expect(result.current.markdown).toBe("abc");
});
