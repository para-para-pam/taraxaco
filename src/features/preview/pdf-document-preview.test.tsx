import { appConfig } from "@/config/app-config";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDocument: vi.fn(),
  createDocumentPdfBlob: vi.fn(),
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: mocks.getDocument,
}));

vi.mock("@/lib/pdf/download-document-pdf", () => ({
  createDocumentPdfBlob: mocks.createDocumentPdfBlob,
}));

import { PdfDocumentPreview } from "./pdf-document-preview";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("PdfDocumentPreview", () => {
  it("renders only nearby pages and caps raster resolution", async () => {
    let finishRaster: (() => void) | undefined;
    const rasterPromise = new Promise<void>((resolve) => {
      finishRaster = resolve;
    });
    const page = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595.28 * scale,
        height: 841.89 * scale,
      }),
      render: vi.fn(() => ({ promise: rasterPromise, cancel: vi.fn() })),
      cleanup: vi.fn(),
    };
    const pdf = {
      numPages: 100,
      getPage: vi.fn(async () => page),
    };
    mocks.createDocumentPdfBlob.mockResolvedValue(new Blob(["pdf"]));
    mocks.getDocument.mockReturnValue({
      promise: Promise.resolve(pdf),
      destroy: vi.fn(),
    });
    vi.stubGlobal("devicePixelRatio", 3);

    const scrollElement = document.createElement("div");
    Object.defineProperty(scrollElement, "clientWidth", { value: 900 });
    Object.defineProperty(scrollElement, "clientHeight", { value: 900 });

    render(
      <PdfDocumentPreview
        markdown="# Large document"
        paperSize="a4"
        orientation="portrait"
        margins={{ ...appConfig.document.defaults.margins }}
        styles={{ ...appConfig.document.defaults.styles }}
        renderKey={{}}
        scrollElement={scrollElement}
        displayScale={1}
        emptyMessage="Empty"
        onPdfBlob={vi.fn()}
        onUpdatingChange={vi.fn()}
        onContentHeightChange={vi.fn()}
      />,
    );

    await waitFor(() => expect(page.render).toHaveBeenCalled());

    expect(document.querySelectorAll('canvas.pdf-page[data-active="true"]')).toHaveLength(0);
    expect(document.querySelector(".pdf-page-slot")).toHaveClass("bg-white");
    finishRaster?.();

    await waitFor(() => {
      expect(document.querySelectorAll(".pdf-page-slot").length).toBeGreaterThan(0);
      expect(
        document.querySelector<HTMLCanvasElement>('canvas.pdf-page[data-active="true"]')?.width,
      ).toBeGreaterThan(0);
    });

    const visiblePages = document.querySelectorAll(".pdf-page-slot");
    const activeCanvases = document.querySelectorAll<HTMLCanvasElement>(
      'canvas.pdf-page[data-active="true"]',
    );
    expect(visiblePages.length).toBeLessThan(pdf.numPages);
    expect(visiblePages.length).toBeLessThanOrEqual(5);
    expect(activeCanvases[0].width).toBeLessThan(1800);
  });

  it("keeps the previous pages visible until the replacement PDF is loaded", async () => {
    const page = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595.28 * scale,
        height: 841.89 * scale,
      }),
      render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
      cleanup: vi.fn(),
    };
    const replacementPages = Array.from({ length: 2 }, () => {
      let finishRender: (() => void) | undefined;
      const renderPromise = new Promise<void>((resolve) => {
        finishRender = resolve;
      });
      return {
        ...page,
        render: vi.fn(() => ({ promise: renderPromise, cancel: vi.fn() })),
        finishRender: () => finishRender?.(),
      };
    });
    const firstPdf = { numPages: 1, getPage: vi.fn(async () => page) };
    const secondPdf = {
      numPages: 2,
      getPage: vi.fn(async (pageNumber: number) => replacementPages[pageNumber - 1]),
    };
    let finishReplacement: ((blob: Blob) => void) | undefined;
    const replacementBlob = new Promise<Blob>((resolve) => {
      finishReplacement = resolve;
    });
    mocks.createDocumentPdfBlob
      .mockResolvedValueOnce(new Blob(["first PDF"]))
      .mockReturnValueOnce(replacementBlob);
    mocks.getDocument
      .mockReturnValueOnce({ promise: Promise.resolve(firstPdf), destroy: vi.fn() })
      .mockReturnValueOnce({ promise: Promise.resolve(secondPdf), destroy: vi.fn() });

    const scrollElement = document.createElement("div");
    Object.defineProperty(scrollElement, "clientWidth", { value: 900 });
    Object.defineProperty(scrollElement, "clientHeight", { value: 900 });
    const onUpdatingChange = vi.fn();
    const sharedProps = {
      paperSize: "a4" as const,
      orientation: "portrait" as const,
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
      scrollElement,
      displayScale: 1,
      emptyMessage: "Empty",
      onPdfBlob: vi.fn(),
      onUpdatingChange,
      onContentHeightChange: vi.fn(),
    };
    const { rerender } = render(
      <PdfDocumentPreview {...sharedProps} markdown="# First" renderKey={{ version: 1 }} />,
    );

    await waitFor(() => {
      expect(
        document.querySelector<HTMLCanvasElement>('canvas[data-active="true"]')?.width,
      ).toBeGreaterThan(0);
      expect(onUpdatingChange).toHaveBeenLastCalledWith(false);
    });
    const previousCanvas = document.querySelector("canvas[data-active='true']");

    rerender(
      <PdfDocumentPreview {...sharedProps} markdown="# Replacement" renderKey={{ version: 2 }} />,
    );

    await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(true));
    expect(screen.queryByText("Rendering preview…")).not.toBeInTheDocument();
    expect(document.querySelector("canvas[data-active='true']")).toBe(previousCanvas);
    expect(screen.getByRole("article", { name: "Accessible document preview" })).toHaveTextContent(
      "First",
    );
    expect(
      screen.getByRole("article", { name: "Accessible document preview" }),
    ).not.toHaveTextContent("Replacement");

    finishReplacement?.(new Blob(["replacement PDF"]));
    await waitFor(() =>
      expect(
        replacementPages.every((replacementPage) => replacementPage.render.mock.calls.length > 0),
      ).toBe(true),
    );
    expect(document.querySelector("canvas[data-active='true']")).toBe(previousCanvas);

    replacementPages[1].finishRender();
    await waitFor(() =>
      expect(document.querySelectorAll('canvas[data-active="true"]')).toHaveLength(2),
    );
    expect(onUpdatingChange).toHaveBeenLastCalledWith(true);
    expect(
      screen.getByRole("article", { name: "Accessible document preview" }),
    ).not.toHaveTextContent("Replacement");

    replacementPages[0].finishRender();
    await waitFor(() => expect(document.querySelectorAll(".pdf-page-slot")).toHaveLength(2));
    await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(false));
    expect([...document.querySelectorAll('canvas[data-active="true"]')]).not.toContain(
      previousCanvas,
    );
    expect(screen.getByRole("article", { name: "Accessible document preview" })).toHaveTextContent(
      "Replacement",
    );
  });

  it("waits for a cancelled raster task before reusing its canvas after a zoom change", async () => {
    let rejectCancelledRender: ((error: Error) => void) | undefined;
    const cancelledRender = new Promise<void>((_, reject) => {
      rejectCancelledRender = reject;
    });
    const cancelPendingRender = vi.fn();
    const page = {
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595.28 * scale,
        height: 841.89 * scale,
      }),
      render: vi
        .fn()
        .mockImplementationOnce(() => ({ promise: Promise.resolve(), cancel: vi.fn() }))
        .mockImplementationOnce(() => ({
          promise: cancelledRender,
          cancel: cancelPendingRender,
        }))
        .mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
      cleanup: vi.fn(),
    };
    const firstPdf = { numPages: 1, getPage: vi.fn(async () => page) };
    const secondPdf = { numPages: 1, getPage: vi.fn(async () => page) };
    mocks.createDocumentPdfBlob
      .mockResolvedValueOnce(new Blob(["first PDF"]))
      .mockResolvedValueOnce(new Blob(["second PDF"]));
    mocks.getDocument
      .mockReturnValueOnce({ promise: Promise.resolve(firstPdf), destroy: vi.fn() })
      .mockReturnValueOnce({ promise: Promise.resolve(secondPdf), destroy: vi.fn() });

    const scrollElement = document.createElement("div");
    Object.defineProperty(scrollElement, "clientWidth", { value: 900 });
    Object.defineProperty(scrollElement, "clientHeight", { value: 900 });
    const onUpdatingChange = vi.fn();
    const sharedProps = {
      paperSize: "a4" as const,
      orientation: "portrait" as const,
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
      scrollElement,
      emptyMessage: "Empty",
      onPdfBlob: vi.fn(),
      onUpdatingChange,
      onContentHeightChange: vi.fn(),
    };
    const firstRenderKey = { version: 1 };
    const secondRenderKey = { version: 2 };
    const { rerender } = render(
      <PdfDocumentPreview
        {...sharedProps}
        markdown="# First"
        renderKey={firstRenderKey}
        displayScale={1}
      />,
    );

    await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(false));
    rerender(
      <PdfDocumentPreview
        {...sharedProps}
        markdown="# Second"
        renderKey={secondRenderKey}
        displayScale={1}
      />,
    );
    await waitFor(() => expect(page.render).toHaveBeenCalledTimes(2));

    rerender(
      <PdfDocumentPreview
        {...sharedProps}
        markdown="# Second"
        renderKey={secondRenderKey}
        displayScale={0.8}
      />,
    );
    await waitFor(() => expect(cancelPendingRender).toHaveBeenCalledTimes(1));
    expect(page.render).toHaveBeenCalledTimes(2);

    rejectCancelledRender?.(new Error("render cancelled"));
    await waitFor(() => expect(page.render).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(false));
    expect(
      [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-active="true"]')].every(
        (canvas) => canvas.width > 0,
      ),
    ).toBe(true);
  });
});
