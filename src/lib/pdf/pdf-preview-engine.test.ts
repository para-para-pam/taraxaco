import { afterEach, expect, it, vi } from "vitest";
import { createDeferred } from "@/testing/deferred";
import { openPreviewPdf, warmPreviewPdf } from "./pdf-preview-engine";

const mocks = vi.hoisted(() => ({ localEngine: vi.fn() }));
vi.mock("@embedpdf/engine", () => ({ localEngine: mocks.localEngine }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
  const raster = createDeferred<{
    width: number;
    height: number;
    stride: number;
    data: ArrayBuffer;
  }>();
  const abort = vi.fn();
  const raw = vi.fn(() => Object.assign(raster.promise, { abort }));
  const close = vi.fn(async () => {});
  const destroy = vi.fn(async () => {});
  const document = {
    pages: { list: async () => ({ pages: [{ ref: { objectNumber: 1 } }] }) },
    page: () => ({ render: { raw } }),
    close,
  };
  const open = vi.fn(() => Object.assign(Promise.resolve(document), { abort: vi.fn() }));
  const warmup = vi.fn();
  mocks.localEngine.mockReturnValue({ open, destroy, warmup });
  const putImageData = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    putImageData,
  } as unknown as CanvasRenderingContext2D);
  vi.stubGlobal(
    "ImageData",
    class {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      constructor(data: Uint8ClampedArray, width: number, height: number) {
        this.data = data;
        this.width = width;
        this.height = height;
      }
    },
  );
  return { raster, raw, abort, close, destroy, open, putImageData, warmup };
}

it("opens PDF bytes locally, paints the worker raster, and releases the engine", async () => {
  const state = setup();
  const bytes = new Uint8Array([37, 80, 68, 70]);
  const task = openPreviewPdf(bytes);
  try {
    const pdf = await task.promise;
    expect(state.open).toHaveBeenCalledWith({ kind: "bytes", bytes });
    const canvas = document.createElement("canvas");
    const render = pdf.renderPage({ canvas, pageNumber: 1, width: 2 });
    state.raster.resolve({
      width: 2,
      height: 1,
      stride: 8,
      data: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255]).buffer,
    });
    await render.promise;
    expect(pdf.pageCount).toBe(1);
    expect(state.raw).toHaveBeenCalledWith(
      expect.objectContaining({ viewport: { kind: "width", width: 2 } }),
    );
    expect([canvas.width, canvas.height]).toEqual([2, 1]);
    expect(state.putImageData.mock.calls[0][0].data).toEqual(
      new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]),
    );
  } finally {
    await task.destroy();
  }
  expect(state.close).toHaveBeenCalledTimes(1);
  expect(state.destroy).toHaveBeenCalledTimes(1);
  await task.destroy();
  expect(state.close).toHaveBeenCalledTimes(1);
});

it("does not paint a cancelled raster even when the worker finishes it", async () => {
  const state = setup();
  const task = openPreviewPdf(new Uint8Array());
  try {
    const pdf = await task.promise;
    const render = pdf.renderPage({
      canvas: document.createElement("canvas"),
      pageNumber: 1,
      width: 1,
    });
    render.cancel();
    state.raster.resolve({ width: 1, height: 1, stride: 4, data: new ArrayBuffer(4) });
    await render.promise;
    expect(state.abort).toHaveBeenCalledTimes(1);
    expect(state.putImageData).not.toHaveBeenCalled();
  } finally {
    await task.destroy();
  }
});

it("shares a renderer during document replacement and closes it after the last document", async () => {
  const state = setup();
  const first = openPreviewPdf(new Uint8Array());
  const second = openPreviewPdf(new Uint8Array());
  await Promise.all([first.promise, second.promise]);
  await first.destroy();
  expect(state.destroy).not.toHaveBeenCalled();
  await second.destroy();
  expect(mocks.localEngine).toHaveBeenCalledTimes(1);
  expect(state.destroy).toHaveBeenCalledTimes(1);
});

it("closes a document that finishes opening after cancellation", async () => {
  const state = setup();
  const opening = createDeferred<Awaited<ReturnType<typeof state.open>>>();
  const opened = await state.open();
  const abort = vi.fn();
  state.open.mockReturnValueOnce(Object.assign(opening.promise, { abort }));
  const task = openPreviewPdf(new Uint8Array());
  const result = task.promise.catch((error: unknown) => error);
  const destroying = task.destroy();
  opening.resolve(opened);
  expect(await result).toMatchObject({ name: "AbortError" });
  await destroying;
  expect(abort).toHaveBeenCalledTimes(1);
  expect(state.close).toHaveBeenCalledTimes(1);
  expect(state.destroy).toHaveBeenCalledTimes(1);
});

it("releases a failed engine so the next open can recover", async () => {
  const state = setup();
  const error = new Error("Worker failed to initialize");
  state.open.mockReturnValueOnce(Object.assign(Promise.reject(error), { abort: vi.fn() }));
  const first = openPreviewPdf(new Uint8Array());
  await expect(first.promise).rejects.toBe(error);
  await first.destroy();
  const second = openPreviewPdf(new Uint8Array());
  await second.promise;
  await second.destroy();
  expect(mocks.localEngine).toHaveBeenCalledTimes(2);
});

it("warms before bytes arrive and transfers ownership to the opened document", async () => {
  const state = setup();
  const release = warmPreviewPdf();
  expect(state.warmup).toHaveBeenCalledTimes(1);
  expect(state.open).not.toHaveBeenCalled();
  const task = openPreviewPdf(new Uint8Array());
  await release();
  await release();
  expect(state.destroy).not.toHaveBeenCalled();
  await task.promise;
  await task.destroy();
  expect(mocks.localEngine).toHaveBeenCalledTimes(1);
  expect(state.destroy).toHaveBeenCalledTimes(1);
});

it("releases an unused warm renderer and starts a fresh one on retry", async () => {
  const state = setup();
  await warmPreviewPdf()();
  expect(state.destroy).toHaveBeenCalledTimes(1);
  await warmPreviewPdf()();
  expect(mocks.localEngine).toHaveBeenCalledTimes(2);
});
