import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDeferred } from "@/testing/deferred";
import { useDocumentStore } from "@/stores/document-store";
import { useMarkdownImport } from "./use-markdown-import";

beforeEach(() => useDocumentStore.getState().newDocument());

function deferredFile(name: string, read: () => Promise<string>) {
  const file = new File([], name);
  Object.defineProperty(file, "text", { value: read });
  return file;
}

describe("Markdown import scheduling", () => {
  it(
    "shares one read across import controls and keeps only the newest pending file",
    testSharesOneReadAcrossImportControlsAndKeepsOnlyTheNewestPendingFile,
  );

  registerSkipsAQueuedReadAfterADocumentSTests();

  it(
    "continues with the latest queued import after an active read fails",
    testContinuesWithTheLatestQueuedImportAfterAnActiveReadFails,
  );

  it(
    "reports unsupported files and read failures, then accepts another import",
    testReportsUnsupportedFilesAndReadFailuresThenAcceptsAnotherImport,
  );
});

async function testSharesOneReadAcrossImportControlsAndKeepsOnlyTheNewestPendingFile() {
  const first = renderHook(() => useMarkdownImport());
  const second = renderHook(() => useMarkdownImport());
  const gate = createDeferred<string>();
  const tracker = trackFileReads();
  const { started, file } = tracker;
  const requests: Promise<void>[] = [];
  try {
    await act(async () => {
      requests.push(first.result.current.importFile(file("first.md", gate.promise)));
      requests.push(
        first.result.current.importFile(file("skipped.md", Promise.resolve("# Skipped"))),
      );
      requests.push(
        second.result.current.importFile(file("latest.md", Promise.resolve("# Latest"))),
      );
      await requests[1];
    });
    expect(started).toEqual(["first.md"]);
    expect(useDocumentStore.getState().markdown).toBe("");
  } finally {
    await act(async () => {
      gate.resolve("# First");
      await Promise.all(requests);
    });
  }
  expect(started).toEqual(["first.md", "latest.md"]);
  expect(tracker.peak()).toBe(1);
  expect(tracker.active()).toBe(0);
  expect(useDocumentStore.getState().markdown).toBe("# Latest");
  expect(second.result.current.statusMessage).toBe("Opened latest.md.");
}

async function testContinuesWithTheLatestQueuedImportAfterAnActiveReadFails() {
  const { result } = renderHook(() => useMarkdownImport());
  const gate = createDeferred<void>();
  await act(async () => {
    const failed = result.current.importFile(
      deferredFile("failed.md", async () => {
        await gate.promise;
        throw new Error("Read failed");
      }),
    );
    const latest = result.current.importFile(deferredFile("latest.txt", async () => ""));
    gate.resolve();
    await Promise.all([failed, latest]);
  });
  expect(result.current.errorMessage).toBeNull();
  expect(useDocumentStore.getState().fileName).toBe("latest.txt");
  expect(useDocumentStore.getState().markdown).toBe("");
}

async function testReportsUnsupportedFilesAndReadFailuresThenAcceptsAnotherImport() {
  const { result } = renderHook(() => useMarkdownImport());
  const unsupportedRead = vi.fn(async () => "bad");
  await act(async () => {
    await result.current.importFile(deferredFile("bad.exe", unsupportedRead));
  });
  expect(result.current.errorMessage).toContain("Choose a Markdown file");
  expect(unsupportedRead).not.toHaveBeenCalled();
  await act(async () => {
    await result.current.importFile(
      deferredFile("bad.md", async () => {
        throw new Error("Read failed");
      }),
    );
  });
  expect(result.current.errorMessage).toContain("could not be read");
  await act(async () => {
    await result.current.importFile(deferredFile("valid.markdown", async () => "# Valid"));
  });
  expect(result.current.errorMessage).toBeNull();
  expect(useDocumentStore.getState().markdown).toBe("# Valid");
}

function registerSkipsAQueuedReadAfterADocumentSTests() {
  it.each(["edit", "new document"])("skips a queued read after a document %s", async (change) => {
    const { result } = renderHook(() => useMarkdownImport());
    const gate = createDeferred<string>();
    const started: string[] = [];
    const requests: Promise<void>[] = [];
    try {
      act(() => {
        requests.push(result.current.importFile(deferredFile("first.md", () => gate.promise)));
        requests.push(
          result.current.importFile(
            deferredFile("queued.md", async () => {
              started.push("queued");
              return "# Queued";
            }),
          ),
        );
        if (change === "edit") useDocumentStore.getState().setMarkdown("# Edited");
        else result.current.handleNewDocument();
      });
    } finally {
      await act(async () => {
        gate.resolve("# First");
        await Promise.all(requests);
      });
    }
    expect(started).toEqual([]);
    expect(useDocumentStore.getState().markdown).toBe(change === "edit" ? "# Edited" : "");
  });
}

function trackFileReads() {
  const started: string[] = [];
  let active = 0;
  let peak = 0;
  const file = (name: string, content: Promise<string>) =>
    deferredFile(name, async () => {
      started.push(name);
      active += 1;
      peak = Math.max(peak, active);
      try {
        return await content;
      } finally {
        active -= 1;
      }
    });

  return { started, file, peak: () => peak, active: () => active };
}
