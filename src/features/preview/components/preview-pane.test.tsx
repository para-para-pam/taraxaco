import { appConfig } from "@/config/app-config";
import { useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";

const mocks = vi.hoisted(() => ({
  scale: 0.9,
  setZoomMode: vi.fn(),
}));

vi.mock("@/lib/pdf/download-document-pdf", () => ({
  downloadPdfBlob: vi.fn(),
}));

vi.mock("@/features/preview/hooks/use-preview-zoom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/preview/hooks/use-preview-zoom")>();
  return {
    ...actual,
    usePreviewZoom: () => ({
      zoomMode: "fit",
      setZoomMode: mocks.setZoomMode,
      scale: mocks.scale,
      paperWidthPx: 794,
    }),
  };
});

vi.mock("./pdf-document-preview", () => ({
  PdfDocumentPreview: function MockPdfDocumentPreview({
    markdown,
    renderKey,
    displayScale,
    rasterScale,
    startH2OnNewPage,
    onPdfBlob,
    onUpdatingChange,
  }: {
    markdown: string;
    renderKey: object;
    displayScale: number;
    rasterScale: number;
    startH2OnNewPage?: boolean;
    onPdfBlob: (blob: Blob | null, renderKey: object) => void;
    onUpdatingChange?: (updating: boolean) => void;
  }) {
    useEffect(() => {
      const blob =
        markdown.trim() && !markdown.includes("NOTREADY")
          ? new Blob([`%PDF-1.4 h2:${startH2OnNewPage ? "on" : "off"}`], {
              type: "application/pdf",
            })
          : null;
      onPdfBlob(blob, renderKey);
      onUpdatingChange?.(markdown.includes("UPDATING"));
    }, [markdown, onPdfBlob, onUpdatingChange, renderKey, startH2OnNewPage]);

    return (
      <div
        data-preview-status={markdown.trim() ? "ready" : "idle"}
        data-testid="pdf-preview"
        data-layout-scale={displayScale}
        data-raster-scale={rasterScale}
      >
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
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    mocks.scale = 0.9;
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
      startH2OnNewPage: false,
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

    await waitFor(() => expect(screen.getByRole("button", { name: "Download PDF" })).toBeEnabled());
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

  it("prevents exporting the previous PDF as soon as the Markdown changes", async () => {
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "# Previous",
    });
    render(<PreviewPane />);
    const download = screen.getByRole("button", { name: "Download PDF" });
    await waitFor(() => expect(download).toBeEnabled());

    act(() => useDocumentStore.getState().setMarkdown("# New content"));

    expect(download).toBeDisabled();
    expect(downloadPdfBlob).not.toHaveBeenCalled();
  });

  it("waits for pane resizing to settle before changing canvas raster scale", async () => {
    vi.useFakeTimers();
    useDocumentStore.setState({ hasDocument: true, fileName: "notes.md", markdown: "# Notes" });
    const { rerender } = render(<PreviewPane />);
    const preview = screen.getByTestId("pdf-preview");
    expect(preview).toHaveAttribute("data-raster-scale", "1");

    mocks.scale = 0.6;
    rerender(<PreviewPane />);
    mocks.scale = 0.45;
    rerender(<PreviewPane />);

    expect(preview).toHaveAttribute("data-raster-scale", "1");
    await act(async () => vi.advanceTimersByTimeAsync(159));
    expect(preview).toHaveAttribute("data-raster-scale", "1");
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(preview).toHaveAttribute("data-raster-scale", "0.45");
  });

  it("keeps export disabled when the current preview is not ready", async () => {
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "NOTREADY",
    });

    render(<PreviewPane />);
    const download = screen.getByRole("button", { name: "Download PDF" });

    await waitFor(() => expect(download).toBeDisabled());
    expect(downloadPdfBlob).not.toHaveBeenCalled();
  });

  it("invalidates export when H2 pagination changes and downloads the regenerated preview blob", async () => {
    const user = userEvent.setup();
    useDocumentStore.setState({
      hasDocument: true,
      markdown: "## First\n\n## Second",
      fileName: "sections.md",
    });
    render(<PreviewPane />);
    const download = screen.getByRole("button", { name: "Download PDF" });
    await waitFor(() => expect(download).toBeEnabled());
    act(() => useDocumentStore.setState({ startH2OnNewPage: true }));
    expect(download).toBeDisabled();
    await waitFor(() => expect(download).toBeEnabled());
    await user.click(download);
    const blob = vi.mocked(downloadPdfBlob).mock.lastCall![0];
    expect(await blob.text()).toContain("h2:on");
  });
});
