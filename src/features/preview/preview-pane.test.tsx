import { appConfig } from "@/config/app-config";
import { useEffect } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/lib/document-store";

vi.mock("@/lib/pdf/download-document-pdf", () => ({
  downloadPdfBlob: vi.fn(),
}));

vi.mock("@/features/preview/pdf-document-preview", () => ({
  PdfDocumentPreview: function MockPdfDocumentPreview({
    markdown,
    renderKey,
    onPdfBlob,
    onUpdatingChange,
  }: {
    markdown: string;
    renderKey: object;
    onPdfBlob: (blob: Blob | null, renderKey: object) => void;
    onUpdatingChange?: (updating: boolean) => void;
  }) {
    useEffect(() => {
      const blob =
        markdown.trim() && !markdown.includes("NOTREADY")
          ? new Blob(["%PDF-1.4"], { type: "application/pdf" })
          : null;
      onPdfBlob(blob, renderKey);
      onUpdatingChange?.(markdown.includes("UPDATING"));
    }, [markdown, onPdfBlob, onUpdatingChange, renderKey]);

    return (
      <div data-preview-status={markdown.trim() ? "ready" : "idle"} data-testid="pdf-preview">
        <canvas className="pdf-page" />
      </div>
    );
  },
}));

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverStub);

import { downloadPdfBlob } from "@/lib/pdf/download-document-pdf";
import { PreviewPane } from "./preview-pane";

describe("PreviewPane Download PDF", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(downloadPdfBlob).mockClear();
    useDocumentStore.setState({
      hasDocument: false,
      fileName: null,
      markdown: "",
      paperSize: appConfig.document.defaults.paperSize,
      orientation: appConfig.document.defaults.orientation,
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
    });
  });

  it("disables Download PDF when there is no document content", () => {
    render(<PreviewPane />);

    expect(screen.getByRole("button", { name: "Download PDF" })).toBeDisabled();
    expect(downloadPdfBlob).not.toHaveBeenCalled();
  });

  it("downloads the same PDF blob the preview rendered", async () => {
    const user = userEvent.setup();
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "# Hello\n\nWorld",
    });

    render(<PreviewPane />);

    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    await waitFor(() => {
      expect(downloadPdfBlob).toHaveBeenCalledTimes(1);
    });
    const [blob, fileName] = vi.mocked(downloadPdfBlob).mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(fileName).toBe("notes.md");
  });

  it("keeps mobile export available while the preview pane is inactive", async () => {
    const user = userEvent.setup();
    useDocumentStore.setState({ hasDocument: true, fileName: "mobile.md", markdown: "# Mobile" });
    const actions = document.createElement("div");
    document.body.append(actions);
    const { unmount } = render(<PreviewPane inert mobileActionsContainer={actions} />);
    try {
      const download = await screen.findByRole("button", { name: "Download PDF" });
      await waitFor(() => expect(download).toBeEnabled());
      await user.click(download);
      expect(downloadPdfBlob).toHaveBeenCalledWith(expect.any(Blob), "mobile.md");
      await user.click(screen.getByRole("button", { name: "Document settings" }));
      expect(await screen.findByRole("dialog", { name: "Document settings" })).toBeInTheDocument();
    } finally {
      unmount();
      actions.remove();
    }
  });

  it("shows an updating chip while the current preview stays on screen", async () => {
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "UPDATING # Hello",
    });

    render(<PreviewPane />);

    expect(await screen.findByRole("status")).toHaveTextContent("Updating preview");
    expect(screen.getByTestId("pdf-preview")).toBeInTheDocument();
  });

  it("shows an error when the preview PDF is not ready", async () => {
    const user = userEvent.setup();
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "NOTREADY",
    });

    render(<PreviewPane />);
    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The preview is not ready to save yet.",
    );
    expect(downloadPdfBlob).not.toHaveBeenCalled();
  });
});
