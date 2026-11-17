import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MARGINS,
  DEFAULT_ORIENTATION,
  DEFAULT_PAPER_SIZE,
  DEFAULT_STYLES,
  useDocumentStore,
} from "@/lib/document-store";

const downloadDocumentPdf = vi.fn(async (_input: unknown): Promise<void> => undefined);

vi.mock("@/lib/pdf/download-document-pdf", () => ({
  downloadDocumentPdf: (input: unknown) => downloadDocumentPdf(input),
}));

vi.mock("@/features/preview/paged-document-preview", () => ({
  PagedDocumentPreview: function MockPagedDocumentPreview() {
    return <div data-testid="paged-preview" />;
  },
}));

vi.mock("@/features/preview/page-settings-dialog", () => ({
  PageSettingsDialog: function MockPageSettingsDialog() {
    return <button type="button">Page</button>;
  },
}));

vi.mock("@/features/preview/style-settings-dialog", () => ({
  StyleSettingsDialog: function MockStyleSettingsDialog() {
    return <button type="button">Style</button>;
  },
}));

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverStub);

import { PreviewPane } from "./preview-pane";

describe("PreviewPane Download PDF", () => {
  beforeEach(() => {
    localStorage.clear();
    downloadDocumentPdf.mockReset();
    downloadDocumentPdf.mockResolvedValue(undefined);
    useDocumentStore.setState({
      hasDocument: false,
      fileName: null,
      markdown: "",
      paperSize: DEFAULT_PAPER_SIZE,
      orientation: DEFAULT_ORIENTATION,
      margins: { ...DEFAULT_MARGINS },
      styles: { ...DEFAULT_STYLES },
    });
  });

  it("disables Download PDF when there is no document content", () => {
    render(<PreviewPane />);

    expect(screen.getByRole("button", { name: "Download PDF" })).toBeDisabled();
    expect(downloadDocumentPdf).not.toHaveBeenCalled();
  });

  it("exports the open document when Download PDF is clicked", async () => {
    const user = userEvent.setup();
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "# Hello\n\nWorld",
    });

    render(<PreviewPane />);

    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    await waitFor(() => {
      expect(downloadDocumentPdf).toHaveBeenCalledTimes(1);
    });
    expect(downloadDocumentPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        markdown: "# Hello\n\nWorld",
        fileName: "notes.md",
        paperSize: DEFAULT_PAPER_SIZE,
        orientation: DEFAULT_ORIENTATION,
      }),
    );
  });

  it("shows an error when export fails", async () => {
    const user = userEvent.setup();
    downloadDocumentPdf.mockRejectedValueOnce(new Error("Export failed."));
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "# Hello",
    });

    render(<PreviewPane />);
    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Export failed.");
  });
});
