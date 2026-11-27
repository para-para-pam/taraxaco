import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  addFonts: vi.fn(),
  addVirtualFileSystem: vi.fn(),
  createPdf: vi.fn(() => ({ getBlob: async () => new Blob(["pdf"]) })),
}));

vi.mock("pdfmake/build/pdfmake", () => ({
  default: {
    addFonts: mocks.addFonts,
    addVirtualFileSystem: mocks.addVirtualFileSystem,
    createPdf: mocks.createPdf,
  },
}));

import { createPdfBlob } from "./create-pdf-blob";

afterEach(() => {
  vi.restoreAllMocks();
  mocks.addFonts.mockClear();
  mocks.addVirtualFileSystem.mockClear();
  mocks.createPdf.mockClear();
});

describe("createPdfBlob font loading", () => {
  it("loads each required font once without the bundled VFS", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(new ArrayBuffer(0), { status: 200 }));

    await createPdfBlob({ content: [] });

    const fetchedUrls = fetch.mock.calls.map(([input]) =>
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    expect(fetchedUrls).toHaveLength(12);
    expect(new Set(fetchedUrls).size).toBe(12);
    expect(fetchedUrls.filter((url) => url.includes("Roboto-Regular.ttf"))).toHaveLength(1);
    expect(mocks.addVirtualFileSystem).toHaveBeenCalledOnce();
    expect(mocks.addVirtualFileSystem.mock.calls[0]?.[0]).toHaveProperty("Roboto-Regular.ttf");
  });
});
