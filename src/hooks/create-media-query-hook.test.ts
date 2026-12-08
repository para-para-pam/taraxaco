import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMediaQueryHook } from "./create-media-query-hook";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createMediaQueryHook", () => {
  it(
    "reads the query, reacts to changes, and stops listening after unmount",
    testReadsTheQueryReactsToChangesAndStopsListeningAfterUnmount,
  );

  it("supports factories for different queries", testSupportsFactoriesForDifferentQueries);
});

function testReadsTheQueryReactsToChangesAndStopsListeningAfterUnmount() {
  let matches = true;
  const events = new EventTarget();
  vi.stubGlobal("matchMedia", (query: string) => {
    if (query !== "(min-width: 64rem)") {
      throw new Error(`Unexpected query: ${query}`);
    }
    return {
      get matches() {
        return matches;
      },
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    };
  });
  const removeListener = vi.spyOn(events, "removeEventListener");
  const useWideLayout = createMediaQueryHook("(min-width: 64rem)");
  const { result, rerender, unmount } = renderHook(() => useWideLayout());

  expect(result.current).toBe(true);
  act(() => {
    matches = false;
    events.dispatchEvent(new Event("change"));
  });
  expect(result.current).toBe(false);
  rerender();
  expect(removeListener).not.toHaveBeenCalled();

  unmount();
  expect(removeListener).toHaveBeenCalledWith("change", expect.any(Function));
}

function testSupportsFactoriesForDifferentQueries() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    addEventListener() {},
    removeEventListener() {},
  }));
  const useReducedMotion = createMediaQueryHook("(prefers-reduced-motion: reduce)");
  const useWideLayout = createMediaQueryHook("(min-width: 64rem)");
  const { result } = renderHook(() => [useReducedMotion(), useWideLayout()]);

  expect(result.current).toEqual([true, false]);
}
