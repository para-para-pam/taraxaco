import { afterEach, describe, expect, it, vi } from "vitest";
import { createDebouncedWriter } from "./document-persistence";

afterEach(() => {
  vi.useRealTimers();
});

describe("createDebouncedWriter", () => {
  it("writes only the latest value after the user stops updating it", async () => {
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
  });

  it("flushes the latest value immediately when requested", async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_value: string) => {});
    const writer = createDebouncedWriter(write, 500, vi.fn());

    writer.schedule("pending");
    await writer.flush();

    expect(write).toHaveBeenCalledExactlyOnceWith("pending");
    expect(vi.getTimerCount()).toBe(0);
  });
});
