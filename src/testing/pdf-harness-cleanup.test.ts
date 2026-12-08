import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeferred } from "./deferred";
import { renderPdfPages } from "./pdf-definition-harness";
import { openPdfBlob } from "./pdf-syntax-harness";

const inspection = vi.hoisted(() => ({ openPdfInspection: vi.fn() }));
vi.mock("./pdf-inspection", () => inspection);
afterEach(() => vi.resetAllMocks());

describe.each([
  { name: "definition harness", open: () => renderPdfPages("# Cleanup") },
  { name: "syntax harness", open: () => openPdfBlob(new Blob()) },
])("$name cleanup", ({ open }) => {
  it("preserves a PDF opening error", () => preservesOpeningError(open));

  it("preserves the original inspection error if destruction also fails", () =>
    preservesInspectionError(open));

  it("destroys the PDF only after the failed batch settles, without starting later pages", () =>
    waitsForFailedBatch(open));
});

async function preservesOpeningError(open: () => Promise<unknown>) {
  const error = new Error("Original PDF failure");
  inspection.openPdfInspection.mockRejectedValue(error);
  await expect(open()).rejects.toBe(error);
}

async function preservesInspectionError(open: () => Promise<unknown>) {
  const error = new Error("Original PDF failure");
  const events: string[] = [];
  inspection.openPdfInspection.mockResolvedValue({
    pageCount: 1,
    readPage: async () => {
      throw error;
    },
    destroy: async () => {
      events.push("destroyed");
      throw new Error("Teardown failed");
    },
  });
  await expect(open()).rejects.toBe(error);
  expect(events).toEqual(["destroyed"]);
}

async function waitsForFailedBatch(open: () => Promise<unknown>) {
  const gate = createDeferred<void>();
  const error = new Error("First page failed");
  const events: string[] = [];
  const started: number[] = [];
  inspection.openPdfInspection.mockResolvedValue({
    pageCount: 3,
    readPage: async (pageNumber: number) => {
      started.push(pageNumber);
      if (pageNumber === 1) throw error;
      await gate.promise;
      events.push("page settled");
      throw new Error("Other page failed");
    },
    destroy: async () => {
      events.push("destroyed");
    },
  });
  const result = open().catch((reason: unknown) => {
    events.push("rejected");
    return reason;
  });
  try {
    await vi.waitFor(() => expect(started).toEqual([1, 2]));
    expect(events).toEqual([]);
  } finally {
    gate.resolve();
    await result;
  }
  expect(await result).toBe(error);
  expect(started).toEqual([1, 2]);
  expect(events).toEqual(["page settled", "destroyed", "rejected"]);
}
