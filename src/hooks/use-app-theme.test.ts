import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppTheme } from "./use-app-theme";

describe("useAppTheme", () => {
  beforeEach(() => {
    document.documentElement.classList.remove("dark");
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove("dark");
    localStorage.clear();
  });

  it(
    "reads the applied theme and keeps consumers synchronized when setting or toggling",
    testReadsTheAppliedThemeAndKeepsConsumersSynchronizedWhenSettingOrToggling,
  );

  it("reflects changes to the root theme class", testReflectsChangesToTheRootThemeClass);

  it(
    "still changes the theme when storage is unavailable",
    testStillChangesTheThemeWhenStorageIsUnavailable,
  );
});

async function testReadsTheAppliedThemeAndKeepsConsumersSynchronizedWhenSettingOrToggling() {
  document.documentElement.classList.add("dark");
  const first = renderHook(() => useAppTheme());
  const second = renderHook(() => useAppTheme());
  expect(first.result.current[0]).toBe("dark");
  expect(second.result.current[0]).toBe("dark");

  act(() => first.result.current[1]("light"));
  await waitFor(() => {
    expect(first.result.current[0]).toBe("light");
    expect(second.result.current[0]).toBe("light");
  });
  expect(document.documentElement).not.toHaveClass("dark");
  expect(localStorage.getItem("taraxaco-theme")).toBe("light");

  act(() => second.result.current[1]());
  await waitFor(() => {
    expect(first.result.current[0]).toBe("dark");
    expect(second.result.current[0]).toBe("dark");
  });
  expect(document.documentElement).toHaveClass("dark");
  expect(localStorage.getItem("taraxaco-theme")).toBe("dark");
}

async function testReflectsChangesToTheRootThemeClass() {
  const { result } = renderHook(() => useAppTheme());
  expect(result.current[0]).toBe("light");
  act(() => document.documentElement.classList.add("dark"));
  await waitFor(() => expect(result.current[0]).toBe("dark"));
}

async function testStillChangesTheThemeWhenStorageIsUnavailable() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Storage unavailable");
  });
  const { result } = renderHook(() => useAppTheme());
  act(() => result.current[1]("dark"));
  await waitFor(() => expect(result.current[0]).toBe("dark"));
  expect(document.documentElement).toHaveClass("dark");
}
