import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeferred } from "./deferred";
import { renderPdfPages } from "./pdf-definition-harness";
import { openPdfBlob } from "./pdf-syntax-harness";

const pdfJs = vi.hoisted(() => ({ getDocument: vi.fn() }));
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => pdfJs);
afterEach(() => vi.resetAllMocks());

describe.each([
  { name: "definition harness", open: () => renderPdfPages("# Cleanup") },
  { name: "syntax harness", open: () => openPdfBlob(new Blob()) },
])("$name cleanup", ({ open }) => {
  it.each(["loading", "inspection"])(
    "preserves the original %s error if destruction also fails",
    async (phase) => {
      const error = new Error("Original PDF failure");
      const events: string[] = [];
      pdfJs.getDocument.mockReturnValue({
        promise:
          phase === "loading"
            ? Promise.reject(error)
            : Promise.resolve({
                numPages: 1,
                getPage: async () => {
                  throw error;
                },
              }),
        destroy: async () => {
          events.push("destroyed");
          throw new Error("Teardown failed");
        },
      });
      await expect(open()).rejects.toBe(error);
      expect(events).toEqual(["destroyed"]);
    },
  );

  it("destroys the PDF only after the failed batch settles, without starting later pages", async () => {
    const gate = createDeferred<void>();
    const error = new Error("First page failed");
    const events: string[] = [];
    const started: number[] = [];
    pdfJs.getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 3,
        getPage: async (pageNumber: number) => {
          started.push(pageNumber);
          if (pageNumber === 1) throw error;
          await gate.promise;
          events.push("page settled");
          throw new Error("Other page failed");
        },
      }),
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
  });
});
