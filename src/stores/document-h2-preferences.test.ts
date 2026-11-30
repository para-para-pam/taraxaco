import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { appConfig } from "@/config/app-config";

vi.mock("@/lib/document/document-persistence", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/document/document-persistence")>()),
  loadSavedDocument: async () => null,
  saveDocument: async () => {},
}));
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => localStorage.clear());

it.each([
  { stored: undefined, expected: false },
  { stored: true, expected: true },
  { stored: false, expected: false },
  { stored: "true", expected: false },
])("restores H2 page breaks with stored=$stored as $expected", async ({ stored, expected }) => {
  localStorage.setItem(appConfig.storage.preferences, JSON.stringify({ startH2OnNewPage: stored }));
  const { useDocumentStore } = await import("./document-store");
  expect(useDocumentStore.getState().startH2OnNewPage).toBe(expected);
});
