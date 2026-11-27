import { afterEach, describe, expect, it, vi } from "vitest";
import { appConfig } from "@/config/app-config";
import { useDocumentStore } from "./document-store";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

describe("document persistence", () => {
  it("does not write document content synchronously when Markdown changes", async () => {
    vi.useFakeTimers();
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    useDocumentStore.getState().setMarkdown("a large document".repeat(1000));
    await Promise.resolve();

    expect(setItem).not.toHaveBeenCalled();
  });

  it("persists preference changes without including the Markdown document", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    useDocumentStore.getState().setMarkdown("private document body");
    await Promise.resolve();
    setItem.mockClear();

    useDocumentStore.getState().setOrientation("landscape");
    await Promise.resolve();

    expect(setItem).toHaveBeenCalledOnce();
    expect(setItem.mock.calls[0]?.[0]).toBe(appConfig.storage.preferences);
    expect(setItem.mock.calls[0]?.[1]).not.toContain("private document body");
  });
});
