import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appConfig } from "@/config/app-config";

vi.mock("@/lib/document/document-persistence", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/document/document-persistence")>()),
  loadSavedDocument: async () => null,
  saveDocument: async () => {},
}));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem(
    appConfig.storage.document,
    JSON.stringify({
      state: {
        hasDocument: true,
        fileName: "saved.md",
        markdown: "# Saved",
        paperSize: "letter",
        orientation: "landscape",
        margins: { ...appConfig.document.defaults.margins },
        styles: { ...appConfig.document.defaults.styles, paragraphSize: 22 },
      },
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("legacy document migration", () => {
  it("keeps the recovery copy and warning when preferences cannot be saved", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is full", "QuotaExceededError");
    });
    const { hydrateDocumentStore, useDocumentPersistenceError } = await import("./document-store");
    await hydrateDocumentStore();
    const { result } = renderHook(() => useDocumentPersistenceError());

    expect(localStorage.getItem(appConfig.storage.document)).not.toBeNull();
    expect(localStorage.getItem(appConfig.storage.preferences)).toBeNull();
    expect(result.current).toContain("could not be saved");
  });

  it("removes the legacy copy only after saving its preferences", async () => {
    const { hydrateDocumentStore } = await import("./document-store");
    await hydrateDocumentStore();

    expect(localStorage.getItem(appConfig.storage.document)).toBeNull();
    expect(JSON.parse(localStorage.getItem(appConfig.storage.preferences)!)).toMatchObject({
      paperSize: "letter",
      orientation: "landscape",
      styles: { paragraphSize: 22 },
    });
  });
});
