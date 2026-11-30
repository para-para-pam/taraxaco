import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";

const previewModuleLoaded = vi.hoisted(() => vi.fn());
vi.mock("./pdf-document-preview", () => {
  previewModuleLoaded();
  return { PdfDocumentPreview: () => <div>PDF preview content</div> };
});

import { PreviewPane } from "./preview-pane";

afterEach(() => {
  useDocumentStore.setState({ hasDocument: false, markdown: "", fileName: null });
});

it("defers the PDF preview module until nonempty Markdown and reuses it after clearing", async () => {
  useDocumentStore.setState({ hasDocument: false, markdown: "", fileName: null });
  render(<PreviewPane />);
  expect(previewModuleLoaded).not.toHaveBeenCalled();
  expect(screen.getByText("Open or create a Markdown file to preview the document.")).toBeVisible();

  act(() => useDocumentStore.setState({ hasDocument: true, markdown: "  \n  " }));
  expect(screen.getByText("Start writing Markdown to see the preview.")).toBeVisible();
  expect(previewModuleLoaded).not.toHaveBeenCalled();

  act(() => useDocumentStore.setState({ markdown: "# Local document" }));
  expect(await screen.findByText("PDF preview content")).toBeVisible();
  expect(previewModuleLoaded).toHaveBeenCalledOnce();

  act(() => useDocumentStore.setState({ markdown: "" }));
  expect(await screen.findByText("Start writing Markdown to see the preview.")).toBeVisible();
  expect(screen.queryByText("PDF preview content")).not.toBeInTheDocument();

  act(() => useDocumentStore.setState({ markdown: "# Another document" }));
  expect(await screen.findByText("PDF preview content")).toBeVisible();
  expect(previewModuleLoaded).toHaveBeenCalledOnce();
});
