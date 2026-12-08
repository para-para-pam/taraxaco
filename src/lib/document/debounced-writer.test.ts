import { afterEach, describe, expect, it, vi } from "vitest";
import { createDebouncedWriter } from "./debounced-writer";

afterEach(() => {
  vi.useRealTimers();
});

describe("createDebouncedWriter", () => {
  it(
    "saves the next queued document even when the preceding write fails",
    testSavesTheNextQueuedDocumentEvenWhenThePrecedingWriteFails,
  );

  it(
    "writes only the latest value after the user stops updating it",
    testWritesOnlyTheLatestValueAfterTheUserStopsUpdatingIt,
  );

  it(
    "flushes the latest value immediately when requested",
    testFlushesTheLatestValueImmediatelyWhenRequested,
  );
});

async function testSavesTheNextQueuedDocumentEvenWhenThePrecedingWriteFails() {
  let rejectOlder!: (error: Error) => void;
  const olderWrite = new Promise<void>((_resolve, reject) => {
    rejectOlder = reject;
  });
  const saved: string[] = [];
  const writer = createDebouncedWriter(
    async (value: string) => {
      if (value === "older") await olderWrite;
      saved.push(value);
    },
    500,
    () => {},
  );

  writer.schedule("older");
  const firstFlush = writer.flush();
  await Promise.resolve();
  writer.schedule("newest");
  const secondFlush = writer.flush();
  rejectOlder(new Error("Temporary storage failure"));
  await Promise.all([firstFlush, secondFlush]);

  expect(saved).toEqual(["newest"]);
}

async function testWritesOnlyTheLatestValueAfterTheUserStopsUpdatingIt() {
  vi.useFakeTimers();
  const write = vi.fn(async (_value: string) => {});
  const writer = createDebouncedWriter(write, 500, vi.fn());

  writer.schedule("first");
  await vi.advanceTimersByTimeAsync(300);
  writer.schedule("latest");
  await vi.advanceTimersByTimeAsync(499);
  expect(write).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(1);
  expect(write).toHaveBeenCalledExactlyOnceWith("latest");
}

async function testFlushesTheLatestValueImmediatelyWhenRequested() {
  vi.useFakeTimers();
  const write = vi.fn(async (_value: string) => {});
  const writer = createDebouncedWriter(write, 500, vi.fn());

  writer.schedule("pending");
  await writer.flush();

  expect(write).toHaveBeenCalledExactlyOnceWith("pending");
  expect(vi.getTimerCount()).toBe(0);
}
