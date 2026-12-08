import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

beforeEach(() => vi.resetModules());

afterEach(() => {
  vi.restoreAllMocks();
  mocks.addFonts.mockClear();
  mocks.addVirtualFileSystem.mockClear();
  mocks.createPdf.mockClear();
});

describe("createPdfBlob font loading", () => {
  it(
    "loads all four styles of only the selected family",
    testLoadsAllFourStylesOfOnlyTheSelectedFamily,
  );

  it(
    "shares concurrent loads and adds families when the font changes",
    testSharesConcurrentLoadsAndAddsFamiliesWhenTheFontChanges,
  );

  it.each(["addVirtualFileSystem", "addFonts"] as const)(
    "retries a failed %s registration without reloading files or registering successful families again",
    async (method) => {
      const fetch = mockFonts();
      mocks[method].mockImplementationOnce(() => {
        throw new Error("Registration failed");
      });
      const { createPdfBlob } = await import("./create-pdf-blob");
      const definition = {
        defaultStyle: { font: "Roboto" },
        content: { text: "code", font: "LiberationMono" },
      };
      await expect(createPdfBlob(definition)).rejects.toThrow("Registration failed");
      expect(mocks.createPdf).not.toHaveBeenCalled();
      await Promise.all([createPdfBlob(definition), createPdfBlob(definition)]);
      expect(fetch).toHaveBeenCalledTimes(8);
      expect(mocks[method]).toHaveBeenCalledTimes(3);
      const calls = mocks[method].mock.calls.length;
      await createPdfBlob(definition);
      expect(mocks[method]).toHaveBeenCalledTimes(calls);
      expect(fetch).toHaveBeenCalledTimes(8);
    },
  );

  it(
    "retries failed files without fetching successful files again",
    testRetriesFailedFilesWithoutFetchingSuccessfulFilesAgain,
  );
});

function mockFonts() {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(new ArrayBuffer(0), { status: 200 }));
}

async function testLoadsAllFourStylesOfOnlyTheSelectedFamily() {
  const fetch = mockFonts();
  const { createPdfBlob } = await import("./create-pdf-blob");
  await createPdfBlob({ defaultStyle: { font: "LiberationSerif" }, content: "Hello" });
  expect(
    fetch.mock.calls
      .map(([url]) =>
        (typeof url === "string" ? url : url instanceof URL ? url.href : url.url)
          .split("/")
          .at(-1)!,
      )
      .sort((a, b) => a.localeCompare(b)),
  ).toEqual([
    "LiberationSerif-Bold.ttf",
    "LiberationSerif-BoldItalic.ttf",
    "LiberationSerif-Italic.ttf",
    "LiberationSerif-Regular.ttf",
  ]);
}

async function testSharesConcurrentLoadsAndAddsFamiliesWhenTheFontChanges() {
  const fetch = mockFonts();
  const { createPdfBlob } = await import("./create-pdf-blob");
  const definition = { defaultStyle: { font: "Roboto" }, content: "Hello" };
  await Promise.all([createPdfBlob(definition), createPdfBlob(definition)]);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(mocks.addVirtualFileSystem).toHaveBeenCalledOnce();
  expect(mocks.addFonts).toHaveBeenCalledOnce();
  await createPdfBlob({
    defaultStyle: { font: "LiberationSerif" },
    content: [{ table: { body: [[{ text: [{ text: "code", font: "LiberationMono" }] }]] } }],
  });
  expect(fetch).toHaveBeenCalledTimes(12);
  expect(new Set(fetch.mock.calls.map(([url]) => url)).size).toBe(12);
  await createPdfBlob(definition);
  expect(fetch).toHaveBeenCalledTimes(12);
  expect(mocks.addVirtualFileSystem).toHaveBeenCalledTimes(3);
  expect(mocks.addFonts).toHaveBeenCalledTimes(3);
}

async function testRetriesFailedFilesWithoutFetchingSuccessfulFilesAgain() {
  const fetch = mockFonts().mockResolvedValueOnce(new Response(null, { status: 503 }));
  const { createPdfBlob } = await import("./create-pdf-blob");
  await expect(createPdfBlob({ content: "Hello" })).rejects.toThrow("Could not load font");
  await createPdfBlob({ content: "Hello" });
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(mocks.createPdf).toHaveBeenCalledOnce();
  await createPdfBlob({ content: "Hello" });
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(mocks.addVirtualFileSystem).toHaveBeenCalledOnce();
  expect(mocks.addFonts).toHaveBeenCalledOnce();
}
