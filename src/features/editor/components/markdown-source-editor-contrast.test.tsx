import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EditorView } from "@codemirror/view";
import { MarkdownSourceEditor } from "./markdown-source-editor";

async function withEditorErrorCheck(run: () => Promise<void>) {
  const loggedErrors: unknown[] = [];
  const errorLog = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    loggedErrors.push(...args);
  });
  try {
    try {
      await run();
    } finally {
      // Include editor teardown in the monitored scope, before restoring the spy.
      cleanup();
    }
    if (loggedErrors.length > 0) {
      throw new AggregateError(
        loggedErrors,
        "Editor logged errors during rendering, measurement, or cleanup.",
      );
    }
  } finally {
    errorLog.mockRestore();
  }
}

afterEach(() => {
  document.documentElement.style.removeProperty("--muted-foreground");
  document.documentElement.style.removeProperty("--foreground");
});

it.each([
  ["light", "#606060", "#202020", "rgb(96, 96, 96)"],
  ["dark", "#bbbbbb", "#ffffff", "rgb(187, 187, 187)"],
])(
  "uses readable %s theme colors for Markdown markers and link destinations",
  (_theme, muted, foreground, expected) =>
    withEditorErrorCheck(async () => {
      document.documentElement.style.setProperty("--muted-foreground", muted);
      document.documentElement.style.setProperty("--foreground", foreground);
      const { container } = render(
        <MarkdownSourceEditor
          id="contrast-editor"
          value={"# Heading\n\n[Link](https://example.com)"}
          onChange={() => {}}
        />,
      );
      await waitFor(() => {
        const spans = [...container.querySelectorAll(".cm-content span")];
        const marker = spans.find((element) => element.textContent === "#");
        const destination = spans.find((element) => element.textContent === "https://example.com");
        expect(marker).toBeDefined();
        expect(destination).toBeDefined();
        expect(getComputedStyle(marker!).color).toBe(expected);
        expect(getComputedStyle(destination!).color).toBe(expected);
      });
      // Exercise text measurement even when this test finishes before the next frame.
      const editorElement = container.querySelector<HTMLElement>(".cm-editor");
      if (!editorElement) throw new Error("CodeMirror editor was not mounted.");
      const view = EditorView.findFromDOM(editorElement);
      if (!view) throw new Error("CodeMirror view was not mounted.");
      expect(() => view.coordsAtPos(1)).not.toThrow();
    }),
);

it("detects a logged CodeMirror measurement failure and restores error monitoring", async () => {
  const originalConsoleError = console.error;
  const failure = new Error("Injected CodeMirror measurement failure");
  await expect(
    withEditorErrorCheck(async () => {
      const { container } = render(
        <MarkdownSourceEditor id="measurement-failure-editor" value="# Text" onChange={() => {}} />,
      );
      const editorElement = container.querySelector<HTMLElement>(".cm-editor");
      if (!editorElement) throw new Error("CodeMirror editor was not mounted.");
      const view = EditorView.findFromDOM(editorElement);
      if (!view) throw new Error("CodeMirror view was not mounted.");
      view.requestMeasure({
        read: () => {
          throw failure;
        },
      });
      // CodeMirror catches this internally: the error check must detect the log.
      expect(() => view.coordsAtPos(1)).not.toThrow();
    }),
  ).rejects.toMatchObject({ name: "AggregateError", errors: [failure] });
  expect(console.error).toBe(originalConsoleError);
  expect(document.querySelector(".cm-editor")).toBeNull();
});
