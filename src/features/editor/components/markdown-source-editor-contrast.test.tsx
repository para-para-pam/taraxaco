import { render, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { EditorView } from "@codemirror/view";
import { MarkdownSourceEditor } from "./markdown-source-editor";

afterEach(() => {
  document.documentElement.style.removeProperty("--muted-foreground");
  document.documentElement.style.removeProperty("--foreground");
});

it.each([
  ["light", "#606060", "#202020", "rgb(96, 96, 96)"],
  ["dark", "#bbbbbb", "#ffffff", "rgb(187, 187, 187)"],
])(
  "uses readable %s theme colors for Markdown markers and link destinations",
  async (_theme, muted, foreground, expected) => {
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
  },
);
