import type { ComponentProps } from "react";
import { createDeferred } from "@/testing/deferred";
import { appConfig } from "@/config/app-config";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  openPreviewPdf: vi.fn(),
  releaseWarmup: vi.fn(async () => {}),
  warmPreviewPdf: vi.fn(),
  generatePdfBlob: vi.fn(),
}));

vi.mock("@/lib/pdf/pdf-preview-engine", () => ({
  openPreviewPdf: mocks.openPreviewPdf,
  warmPreviewPdf: () => {
    mocks.warmPreviewPdf();
    return mocks.releaseWarmup;
  },
}));

vi.mock("@/lib/processing/document-processing-client", async () => {
  const { parseDocument } = await import("@/lib/markdown/parsed-document");
  return {
    processDocument: async (input: { markdown: string }) => ({
      blob: await mocks.generatePdfBlob(input),
      document: structuredClone(parseDocument(input.markdown)),
    }),
  };
});

import { PdfDocumentPreview } from "./pdf-document-preview";

function createPreviewProps(overrides: Partial<ComponentProps<typeof PdfDocumentPreview>> = {}) {
  return {
    markdown: "# Document",
    paperSize: "a4" as const,
    orientation: "portrait" as const,
    margins: { ...appConfig.document.defaults.margins },
    styles: { ...appConfig.document.defaults.styles },
    renderKey: {},
    scrollElement: null,
    displayScale: 1,
    emptyMessage: "Empty",
    onPdfBlob: vi.fn(),
    onUpdatingChange: vi.fn(),
    onContentHeightChange: vi.fn(),
    ...overrides,
  };
}

function createScrollElement() {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: 900 });
  Object.defineProperty(element, "clientHeight", { value: 900 });
  return element;
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("regenerates PDF input when only H2 pagination changes", async () => {
  mocks.generatePdfBlob.mockImplementation(() => new Promise<Blob>(() => {}));
  const props = createPreviewProps({
    markdown: "## First\n\n## Second",
  });
  const { rerender } = render(<PdfDocumentPreview {...props} startH2OnNewPage={false} />);
  expect(mocks.generatePdfBlob).toHaveBeenLastCalledWith(
    expect.objectContaining({ startH2OnNewPage: false }),
  );
  rerender(<PdfDocumentPreview {...props} startH2OnNewPage />);
  await waitFor(() =>
    expect(mocks.generatePdfBlob).toHaveBeenLastCalledWith(
      expect.objectContaining({ startH2OnNewPage: true }),
    ),
  );
  expect(mocks.generatePdfBlob).toHaveBeenCalledTimes(2);
});

describe("PdfDocumentPreview", () => {
  it(
    "reports a failed PDF update and stops the loading state",
    testReportsAFailedPDFUpdateAndStopsTheLoadingState,
  );

  it(
    "releases a renderer that fails to load and preserves the original error",
    testReleasesARendererThatFailsToLoadAndPreservesTheOriginalError,
  );

  it(
    "clears a rendered PDF when input becomes empty and can render again",
    testClearsARenderedPDFWhenInputBecomesEmptyAndCanRenderAgain,
  );

  registerRecoversASCanvasLostDuringResizingTests();

  it(
    "renders only nearby pages and caps raster resolution",
    testRendersOnlyNearbyPagesAndCapsRasterResolution,
  );

  it(
    "keeps the current raster during pane resizing and renders only the settled scale",
    testKeepsTheCurrentRasterDuringPaneResizingAndRendersOnlyTheSettledScale,
  );

  it(
    "keeps the previous pages visible until the replacement PDF is loaded",
    testKeepsThePreviousPagesVisibleUntilTheReplacementPDFIsLoaded,
  );

  it(
    "waits for a cancelled raster task before reusing its canvas after a zoom change",
    testWaitsForACancelledRasterTaskBeforeReusingItsCanvasAfterAZoomChange,
  );
});

it("warms the renderer during generation and releases it on cancellation", () => {
  mocks.generatePdfBlob.mockImplementation(() => new Promise<Blob>(() => {}));
  const { unmount } = render(<PdfDocumentPreview {...createPreviewProps()} />);
  expect(mocks.warmPreviewPdf).toHaveBeenCalledTimes(1);
  expect(mocks.warmPreviewPdf.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.generatePdfBlob.mock.invocationCallOrder[0],
  );
  expect(mocks.openPreviewPdf).not.toHaveBeenCalled();
  unmount();
  expect(mocks.releaseWarmup).toHaveBeenCalledTimes(1);
});

it("does not warm a renderer for an empty workspace", () => {
  render(<PdfDocumentPreview {...createPreviewProps({ markdown: "  " })} />);
  expect(mocks.warmPreviewPdf).not.toHaveBeenCalled();
  expect(mocks.generatePdfBlob).not.toHaveBeenCalled();
});

it("renders the viewport before either neighboring page and becomes ready without waiting for them", async () => {
  const { pages, renderPage } = mockDeferredPdfPages();
  const scrollElement = createScrollElement();
  const props = createPreviewProps({ scrollElement });
  const { container } = render(<PdfDocumentPreview {...props} />);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  mockScrolledHost(container, scrollElement);
  renderPage.mockClear();
  scrollElement.scrollTop = 3500;
  fireEvent.scroll(scrollElement);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  expect(renderPage.mock.calls.map(([input]) => input.pageNumber)).toEqual([4]);
  await act(async () => pages[3].resolve());
  await waitFor(() => expect(container.firstChild).toHaveAttribute("data-preview-status", "ready"));
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false);
  await waitFor(() =>
    expect(renderPage.mock.calls.map(([input]) => input.pageNumber)).toEqual([4, 3, 5]),
  );
});

it("prioritizes the viewport again when returning to pages whose canvases were released", async () => {
  const { pages, renderPage } = mockDeferredPdfPages();
  const scrollElement = createScrollElement();
  const { container } = render(<PdfDocumentPreview {...createPreviewProps({ scrollElement })} />);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  mockScrolledHost(container, scrollElement);
  scrollElement.scrollTop = 3500;
  fireEvent.scroll(scrollElement);
  await waitFor(() =>
    expect(renderPage.mock.calls.some(([input]) => input.pageNumber === 4)).toBe(true),
  );
  await act(async () => pages[3].resolve());
  scrollElement.scrollTop = 7000;
  fireEvent.scroll(scrollElement);
  await waitFor(() =>
    expect(renderPage.mock.calls.some(([input]) => input.pageNumber === 7)).toBe(true),
  );
  await act(async () => pages[6].resolve());
  renderPage.mockClear();
  scrollElement.scrollTop = 3500;
  fireEvent.scroll(scrollElement);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  expect(renderPage.mock.calls[0][0].pageNumber).toBe(4);
});

function mockDeferredPdfPages() {
  const pages = Array.from({ length: 10 }, () => createDeferred<void>());
  const renderPage = vi.fn(({ pageNumber }: { pageNumber: number }) => ({
    promise: pages[pageNumber - 1].promise,
    cancel: vi.fn(),
  }));
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve({ pageCount: 10, renderPage }),
    destroy: vi.fn(async () => {}),
  });
  return { pages, renderPage };
}

it("finishes an update when scrolling removes the only unfinished visible page", async () => {
  const first = createDeferred<void>();
  const second = createDeferred<void>();
  const renderPage = vi.fn(({ pageNumber }: { pageNumber: number }) => ({
    promise: pageNumber === 1 ? first.promise : second.promise,
    cancel: vi.fn(),
  }));
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve({ pageCount: 10, renderPage }),
    destroy: vi.fn(async () => {}),
  });
  const scrollElement = createScrollElement();
  const props = createPreviewProps({ scrollElement, displayScale: 0.6 });
  const { container } = render(<PdfDocumentPreview {...props} />);
  await waitFor(() => expect(renderPage).toHaveBeenCalled());
  mockScrolledHost(container, scrollElement);
  await act(async () => second.resolve());
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(true);
  scrollElement.scrollTop = 700;
  fireEvent.scroll(scrollElement);
  await waitFor(() => expect(container.firstChild).toHaveAttribute("data-preview-status", "ready"));
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false);
});

function mockScrolledHost(container: HTMLElement, scrollElement: HTMLDivElement) {
  const host = container.querySelector('div[aria-hidden="true"]')!;
  // JSDOM does not move the page host when its detached viewport scrolls.
  Object.defineProperty(host, "getBoundingClientRect", {
    value: () => new DOMRect(0, -scrollElement.scrollTop),
  });
}

function mockPdfReplacement() {
  const page = {
    render: vi.fn((_input: { canvas: HTMLCanvasElement; pageNumber: number }) => ({
      promise: Promise.resolve(),
      cancel: vi.fn(),
    })),
  };
  const replacementPages = Array.from({ length: 2 }, () => {
    const raster = createDeferred<void>();
    return {
      ...page,
      render: vi.fn((_input: { canvas: HTMLCanvasElement; pageNumber: number }) => ({
        promise: raster.promise,
        cancel: vi.fn(),
      })),
      finishRender: () => raster.resolve(),
    };
  });
  const firstPdf = { pageCount: 1, renderPage: page.render };
  const secondPdf = {
    pageCount: 2,
    renderPage: (input: { canvas: HTMLCanvasElement; pageNumber: number }) =>
      replacementPages[input.pageNumber - 1].render(input),
  };
  const replacement = createDeferred<Blob>();
  mocks.generatePdfBlob
    .mockResolvedValueOnce(new Blob(["first PDF"]))
    .mockReturnValueOnce(replacement.promise);
  mocks.openPreviewPdf
    .mockReturnValueOnce({ promise: Promise.resolve(firstPdf), destroy: vi.fn(async () => {}) })
    .mockReturnValueOnce({ promise: Promise.resolve(secondPdf), destroy: vi.fn(async () => {}) });

  return { replacementPages, replacement };
}

async function testReportsAFailedPDFUpdateAndStopsTheLoadingState() {
  mocks.generatePdfBlob.mockRejectedValueOnce(new Error("PDF generation failed"));
  const onUpdatingChange = vi.fn();

  render(
    <PdfDocumentPreview
      {...createPreviewProps()}
      markdown="# Broken update"
      renderKey={{ version: 1 }}
      scrollElement={document.createElement("div")}
      displayScale={1}
      emptyMessage="Empty"
      onUpdatingChange={onUpdatingChange}
    />,
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("PDF generation failed");
  expect(onUpdatingChange).toHaveBeenLastCalledWith(false);
  expect(mocks.openPreviewPdf).not.toHaveBeenCalled();
  expect(mocks.releaseWarmup).toHaveBeenCalledTimes(1);
}

async function testReleasesARendererThatFailsToLoadAndPreservesTheOriginalError() {
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  const destroy = vi.fn(async () => {
    throw new Error("Cleanup failed");
  });
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve().then(() => {
      throw new Error("Renderer failed");
    }),
    destroy,
  });
  const props = createPreviewProps();
  render(<PdfDocumentPreview {...props} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Renderer failed");
  await waitFor(() => expect(destroy).toHaveBeenCalledTimes(1));
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false);
  expect(props.onPdfBlob).toHaveBeenLastCalledWith(null, props.renderKey);
}

async function testClearsARenderedPDFWhenInputBecomesEmptyAndCanRenderAgain() {
  const page = {
    render: vi.fn((_input: { canvas: HTMLCanvasElement; pageNumber: number }) => ({
      promise: Promise.resolve(),
      cancel: vi.fn(),
    })),
  };
  const destroy = vi.fn(async () => {});
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve({ pageCount: 1, renderPage: page.render }),
    destroy,
  });
  const scrollElement = document.createElement("div");
  Object.defineProperty(scrollElement, "clientHeight", { value: 900 });
  const props = createPreviewProps({
    scrollElement,
  });
  const { container, rerender } = render(
    <PdfDocumentPreview {...props} markdown="# Document" renderKey={{}} />,
  );
  await waitFor(() => expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false));
  expect(container.querySelector('canvas[data-active="true"]')).not.toBeNull();

  const emptyKey = {};
  rerender(<PdfDocumentPreview {...props} markdown="  " renderKey={emptyKey} />);
  expect(screen.getByText("Empty")).toBeInTheDocument();
  expect(container.querySelector("canvas")).toBeNull();
  expect(container.firstChild).toHaveAttribute("data-preview-status", "idle");
  expect(props.onPdfBlob).toHaveBeenLastCalledWith(null, emptyKey);
  expect(props.onContentHeightChange).toHaveBeenLastCalledWith(0);
  expect(destroy).toHaveBeenCalledTimes(1);

  rerender(<PdfDocumentPreview {...props} markdown="# Again" renderKey={{}} />);
  await waitFor(() => expect(container.firstChild).toHaveAttribute("data-preview-status", "ready"));
  expect(container.querySelector('canvas[data-active="true"]')).not.toBeNull();
}

async function testRendersOnlyNearbyPagesAndCapsRasterResolution() {
  const { raster, page, pdf } = mockLargePdf();
  vi.stubGlobal("devicePixelRatio", 3);

  const scrollElement = createScrollElement();

  render(
    <PdfDocumentPreview
      {...createPreviewProps()}
      markdown="# Large document"
      renderKey={{}}
      scrollElement={scrollElement}
      displayScale={1}
      emptyMessage="Empty"
      onUpdatingChange={vi.fn()}
    />,
  );

  await waitFor(() => expect(page.render).toHaveBeenCalled());

  expect(document.querySelectorAll('canvas.pdf-page[data-active="true"]')).toHaveLength(0);
  expect(document.querySelector(".pdf-page-slot")).toHaveClass("bg-white");
  raster.resolve();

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
  expect(visiblePages.length).toBeLessThan(pdf.pageCount);
  expect(visiblePages.length).toBeLessThanOrEqual(5);
  expect(activeCanvases[0].width).toBeLessThan(1800);

  pdf.renderPage.mockClear();
  scrollElement.scrollTop = 50000;
  fireEvent.scroll(scrollElement);
  await waitFor(() => expect(pdf.renderPage).toHaveBeenCalled());
  expect(pdf.renderPage.mock.calls.every(([input]) => input.pageNumber > 30)).toBe(true);
  expect(document.querySelectorAll(".pdf-page-slot").length).toBeLessThanOrEqual(6);
}

async function testKeepsTheCurrentRasterDuringPaneResizingAndRendersOnlyTheSettledScale() {
  const page = {
    render: vi.fn((_input: { canvas: HTMLCanvasElement; pageNumber: number }) => ({
      promise: Promise.resolve(),
      cancel: vi.fn(),
    })),
  };
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve({ pageCount: 1, renderPage: page.render }),
    destroy: vi.fn(async () => {}),
  });
  const scrollElement = createScrollElement();
  const props = createPreviewProps({
    markdown: "# Resize stability",
    scrollElement,
  });
  const { rerender } = render(
    <PdfDocumentPreview {...props} displayScale={0.9} rasterScale={0.9} />,
  );
  await waitFor(() => expect(page.render).toHaveBeenCalledTimes(1));

  rerender(<PdfDocumentPreview {...props} displayScale={0.7} rasterScale={0.9} />);
  rerender(<PdfDocumentPreview {...props} displayScale={0.5} rasterScale={0.9} />);
  expect(page.render).toHaveBeenCalledTimes(1);

  rerender(<PdfDocumentPreview {...props} displayScale={0.5} rasterScale={0.5} />);
  await waitFor(() => expect(page.render).toHaveBeenCalledTimes(2));
}

async function testKeepsThePreviousPagesVisibleUntilTheReplacementPDFIsLoaded() {
  const { replacementPages, replacement } = mockPdfReplacement();

  const scrollElement = createScrollElement();
  const onUpdatingChange = vi.fn();
  const sharedProps = createPreviewProps({
    scrollElement,
    onUpdatingChange,
  });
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
  expect(accessiblePreview()).toHaveTextContent("First");
  expect(accessiblePreview()).not.toHaveTextContent("Replacement");

  await startReplacementPage(replacement, replacementPages, previousCanvas, onUpdatingChange);

  replacementPages[0].finishRender();
  await waitFor(() => expect(document.querySelectorAll(".pdf-page-slot")).toHaveLength(2));
  await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(false));
  expect([...document.querySelectorAll('canvas[data-active="true"]')]).not.toContain(
    previousCanvas,
  );
  expect(accessiblePreview()).toHaveTextContent("Replacement");
  await waitFor(() => expect(replacementPages[1].render).toHaveBeenCalled());
  await act(async () => replacementPages[1].finishRender());
  expect(document.querySelectorAll('canvas[data-active="true"]')).toHaveLength(2);
}

async function testWaitsForACancelledRasterTaskBeforeReusingItsCanvasAfterAZoomChange() {
  const { page, cancelPendingRender, rejectCancelledRender } = mockCancelledRender();

  const scrollElement = createScrollElement();
  const onUpdatingChange = vi.fn();
  const sharedProps = createPreviewProps({
    scrollElement,
    onUpdatingChange,
  });
  const firstRenderKey = { version: 1 };
  const secondRenderKey = { version: 2 };
  const firstProps = {
    ...sharedProps,
    markdown: "# First",
    renderKey: firstRenderKey,
    displayScale: 1,
  };
  const secondProps = {
    ...sharedProps,
    markdown: "# Second",
    renderKey: secondRenderKey,
    displayScale: 1,
  };
  const { rerender } = render(<PdfDocumentPreview {...firstProps} />);

  await waitFor(() => expect(onUpdatingChange).toHaveBeenLastCalledWith(false));
  rerender(<PdfDocumentPreview {...secondProps} />);
  await waitFor(() => expect(page.render).toHaveBeenCalledTimes(2));

  rerender(<PdfDocumentPreview {...secondProps} displayScale={0.8} />);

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
}

function registerRecoversASCanvasLostDuringResizingTests() {
  it.each(["displayed", "in progress"])(
    "recovers a %s canvas lost during resizing",
    testRecoversCanvas,
  );
}

function mockLargePdf() {
  const raster = createDeferred<void>();
  const page = {
    render: vi.fn((_input: { canvas: HTMLCanvasElement; pageNumber: number }) => ({
      promise: raster.promise,
      cancel: vi.fn(),
    })),
  };
  const pdf = {
    pageCount: 100,
    renderPage: page.render,
  };
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve(pdf),
    destroy: vi.fn(async () => {}),
  });

  return { raster, page, pdf };
}

function mockCancelledRender() {
  let rejectCancelledRender: ((error: Error) => void) | undefined;
  const cancelledRender = new Promise<void>((_, reject) => {
    rejectCancelledRender = reject;
  });
  const cancelPendingRender = vi.fn();
  const page = {
    render: vi
      .fn()
      .mockImplementationOnce(() => ({ promise: Promise.resolve(), cancel: vi.fn() }))
      .mockImplementationOnce(() => ({
        promise: cancelledRender,
        cancel: cancelPendingRender,
      }))
      .mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
  };
  const firstPdf = { pageCount: 1, renderPage: page.render };
  const secondPdf = { pageCount: 1, renderPage: page.render };
  mocks.generatePdfBlob
    .mockResolvedValueOnce(new Blob(["first PDF"]))
    .mockResolvedValueOnce(new Blob(["second PDF"]));
  mocks.openPreviewPdf
    .mockReturnValueOnce({ promise: Promise.resolve(firstPdf), destroy: vi.fn(async () => {}) })
    .mockReturnValueOnce({ promise: Promise.resolve(secondPdf), destroy: vi.fn(async () => {}) });

  return { page, cancelPendingRender, rejectCancelledRender };
}

function mockContextRecovery() {
  const resize = createDeferred<void>();
  const page = {
    render: vi
      .fn((_params: { canvas: HTMLCanvasElement }) => ({
        promise: Promise.resolve(),
        cancel: vi.fn(),
      }))
      .mockImplementationOnce(() => ({ promise: Promise.resolve(), cancel: vi.fn() }))
      .mockImplementationOnce(() => ({ promise: resize.promise, cancel: vi.fn() })),
  };
  mocks.generatePdfBlob.mockResolvedValue(new Blob(["pdf"]));
  mocks.openPreviewPdf.mockReturnValue({
    promise: Promise.resolve({ pageCount: 1, renderPage: page.render }),
    destroy: vi.fn(async () => {}),
  });
  const scrollElement = createScrollElement();
  const props = createPreviewProps({
    scrollElement,
  });

  return { resize, page, props };
}

async function startReplacementPage(
  replacement: ReturnType<typeof mockPdfReplacement>["replacement"],
  replacementPages: ReturnType<typeof mockPdfReplacement>["replacementPages"],
  previousCanvas: Element | null,
  onUpdatingChange: ReturnType<typeof vi.fn>,
) {
  replacement.resolve(new Blob(["replacement PDF"]));
  await waitFor(() => expect(replacementPages[0].render).toHaveBeenCalled());
  expect(document.querySelector("canvas[data-active='true']")).toBe(previousCanvas);
  expect(replacementPages[1].render).not.toHaveBeenCalled();
  expect(onUpdatingChange).toHaveBeenLastCalledWith(true);
  expect(accessiblePreview()).not.toHaveTextContent("Replacement");
}

function accessiblePreview() {
  return screen.getByRole("article", { name: "Accessible document preview" });
}

async function testRecoversCanvas(phase: string) {
  const { resize, page, props } = mockContextRecovery();
  const { container, rerender, unmount } = render(
    <PdfDocumentPreview {...props} displayScale={1} />,
  );
  await waitFor(() => expect(container.querySelector('canvas[data-active="true"]')).not.toBeNull());

  rerender(<PdfDocumentPreview {...props} displayScale={0.3} />);
  await waitFor(() => expect(page.render).toHaveBeenCalledTimes(2));
  const canvas = page.render.mock.calls[1][0].canvas;
  if (phase === "displayed") {
    await act(async () => resize.resolve());
    expect(canvas).toHaveStyle({ visibility: "visible" });
  }
  const contextLost = new Event("contextlost", { cancelable: true });
  fireEvent(canvas, contextLost);

  expect(contextLost.defaultPrevented).toBe(false);
  expect(canvas).toHaveStyle({ visibility: "hidden" });
  await act(async () => resize.resolve());
  expect(canvas).toHaveStyle({ visibility: "hidden" });
  fireEvent(canvas, new Event("contextrestored"));
  await waitFor(() => expect(page.render).toHaveBeenCalledTimes(3));
  await waitFor(() => {
    const restoredCanvas = container.querySelector<HTMLCanvasElement>('canvas[data-active="true"]');
    expect(restoredCanvas?.width).toBeGreaterThan(0);
    expect(restoredCanvas).toHaveStyle({ visibility: "visible" });
  });
  expect(mocks.generatePdfBlob).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  const owner = container.querySelector(".pdf-page-slot")!;
  const removeListener = vi.spyOn(owner, "removeEventListener");
  unmount();
  expect(removeListener).toHaveBeenCalledWith("contextlost", expect.any(Function), true);
  expect(removeListener).toHaveBeenCalledWith("contextrestored", expect.any(Function), true);
}
