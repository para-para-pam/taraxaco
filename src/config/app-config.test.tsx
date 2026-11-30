import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
  localStorage.clear();
});

it("keeps the startup year across renders and remounts, and refreshes on a new initialization", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T12:00:00Z"));
  vi.resetModules();
  const { appConfig } = await import("./app-config");
  function Year() {
    return <p>{appConfig.runtime.currentYear}</p>;
  }
  const view = render(<Year />);
  expect(screen.getByText("2026")).toBeInTheDocument();
  vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
  view.rerender(<Year />);
  expect(screen.getByText("2026")).toBeInTheDocument();
  view.unmount();
  render(<Year />);
  expect(screen.getByText("2026")).toBeInTheDocument();
  vi.resetModules();
  const fresh = await import("./app-config");
  expect(fresh.appConfig.runtime.currentYear).toBe("2027");
});

it("protects nested configuration while document state uses mutable copies", async () => {
  const { appConfig } = await import("./app-config");
  const { useDocumentStore } = await import("@/stores/document-store");
  expect(Reflect.set(appConfig.document.defaults.margins, "top", 99)).toBe(false);
  expect(Reflect.set(appConfig.workspace.initialLayout, "markdown-panel", 10)).toBe(false);
  const state = useDocumentStore.getState();
  expect(state.margins).not.toBe(appConfig.document.defaults.margins);
  state.setMargins({ top: 30 });
  state.setStyles({ paragraphSize: 22 });
  state.resetPageSettings();
  state.resetStyles();
  expect(useDocumentStore.getState().margins).toEqual(appConfig.document.defaults.margins);
  expect(useDocumentStore.getState().styles).toEqual(appConfig.document.defaults.styles);
});

it("rehydrates existing document preferences using the unchanged storage key", async () => {
  vi.resetModules();
  localStorage.setItem(
    "taraxaco-document",
    JSON.stringify({
      state: {
        markdown: "# Saved locally",
        hasDocument: true,
        fileName: "notes.md",
        paperSize: "letter",
      },
      version: 0,
    }),
  );
  const { useDocumentStore } = await import("@/stores/document-store");
  expect(useDocumentStore.getState()).toMatchObject({
    markdown: "# Saved locally",
    hasDocument: true,
    fileName: "notes.md",
    paperSize: "letter",
  });
});
