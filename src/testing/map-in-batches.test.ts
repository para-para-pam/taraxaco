import { describe, expect, it, vi } from "vitest";
import { createDeferred } from "./deferred";
import { mapInBatches } from "./map-in-batches";

describe("mapInBatches", () => {
  it(
    "bounds active work, preserves input order, and processes a partial final batch",
    testBoundsActiveWorkPreservesInputOrderAndProcessesAPartialFinalBatch,
  );

  it(
    "returns an empty result without invoking the mapper for empty input",
    testReturnsAnEmptyResultWithoutInvokingTheMapperForEmptyInput,
  );

  registerSettlesActiveWorkBeforePropagatingFailureSyncThrowSTests();

  it.each([0, -1, 1.5, Infinity, NaN])("rejects unsafe batch size %s", async (size) => {
    await expect(mapInBatches([1], size, async (value) => value)).rejects.toThrow(RangeError);
  });
});

async function testBoundsActiveWorkPreservesInputOrderAndProcessesAPartialFinalBatch() {
  const gates = Array.from({ length: 5 }, () => createDeferred<string>());
  const started: number[] = [];
  let active = 0;
  let peak = 0;
  const result = mapInBatches(["a", "b", "c", "d", "e"], 2, async (item, index) => {
    started.push(index);
    active += 1;
    peak = Math.max(peak, active);
    const suffix = await gates[index]!.promise;
    active -= 1;
    return item + suffix;
  });

  await vi.waitFor(() => expect(started).toEqual([0, 1]));
  gates[1]!.resolve("1");
  await vi.waitFor(() => expect(active).toBe(1));
  expect(started).toEqual([0, 1]);
  gates[0]!.resolve("0");
  await vi.waitFor(() => expect(started).toEqual([0, 1, 2, 3]));
  gates[3]!.resolve("3");
  gates[2]!.resolve("2");
  await vi.waitFor(() => expect(started).toEqual([0, 1, 2, 3, 4]));
  gates[4]!.resolve("4");

  expect(await result).toEqual(["a0", "b1", "c2", "d3", "e4"]);
  expect(peak).toBe(2);
  expect(active).toBe(0);
}

async function testReturnsAnEmptyResultWithoutInvokingTheMapperForEmptyInput() {
  const mapper = vi.fn(async (value: number) => value);
  expect(await mapInBatches([], 2, mapper)).toEqual([]);
  expect(mapper).not.toHaveBeenCalled();
}

function registerSettlesActiveWorkBeforePropagatingFailureSyncThrowSTests() {
  it.each([false, true])(
    "settles active work before propagating failure (sync throw: %s)",
    async (synchronous) => {
      const gate = createDeferred<void>();
      const error = new Error("Page failed");
      const events: string[] = [];
      const started: number[] = [];
      const result = mapInBatches([0, 1, 2], 2, (item) => {
        started.push(item);
        if (item === 0) {
          if (synchronous) throw error;
          return Promise.reject(error);
        }
        return gate.promise.then(() => {
          events.push("settled");
          return item;
        });
      }).catch((reason: unknown) => {
        events.push("rejected");
        return reason;
      });

      await vi.waitFor(() => expect(started).toEqual([0, 1]));
      expect(events).toEqual([]);
      gate.resolve();
      expect(await result).toBe(error);
      expect(events).toEqual(["settled", "rejected"]);
      expect(started).toEqual([0, 1]);
    },
  );
}
