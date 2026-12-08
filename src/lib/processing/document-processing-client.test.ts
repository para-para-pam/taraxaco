import { parseDocument } from "@/lib/markdown/parsed-document";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appConfig } from "@/config/app-config";

class TestWorker extends EventTarget {
  static instances: TestWorker[] = [];
  requests: Array<{ id: number; input: { markdown: string } }> = [];
  terminated = false;
  constructor() {
    super();
    TestWorker.instances.push(this);
  }
  postMessage(value: { id: number; input: { markdown: string } }) {
    this.requests.push(structuredClone(value));
  }
  terminate() {
    this.terminated = true;
  }
  complete(index = 0) {
    const result = {
      blob: new Blob([this.requests[index].input.markdown]),
      document: structuredClone(parseDocument(this.requests[index].input.markdown)),
    };
    this.dispatchEvent(
      new MessageEvent("message", {
        data: { id: this.requests[index].id, result },
      }),
    );
    return result;
  }
}

const input = (markdown: string) => ({
  markdown,
  paperSize: appConfig.document.defaults.paperSize,
  orientation: appConfig.document.defaults.orientation,
  margins: { ...appConfig.document.defaults.margins },
  styles: { ...appConfig.document.defaults.styles },
});

beforeEach(() => {
  vi.resetModules();
  TestWorker.instances = [];
  vi.stubGlobal("Worker", TestWorker);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("document processing client", () => {
  it(
    "starts lazily and sends only the latest pending document after the active job",
    testStartsLazilyAndSendsOnlyTheLatestPendingDocumentAfterTheActiveJob,
  );

  it(
    "rejects cancelled active work and waits for it before dispatching a replacement",
    testRejectsCancelledActiveWorkAndWaitsForItBeforeDispatchingAReplacement,
  );

  it(
    "does not dispatch cancelled queued work or start a worker for an aborted request",
    testDoesNotDispatchCancelledQueuedWorkOrStartAWorkerForAnAbortedRequest,
  );

  registerRejectsAllWorkOnSAndRecreatesTheWorkerOnRetryTests();

  it(
    "recovers after a synchronous worker transport failure",
    testRecoversAfterASynchronousWorkerTransportFailure,
  );

  it(
    "reports generation errors without poisoning the next document",
    testReportsGenerationErrorsWithoutPoisoningTheNextDocument,
  );
});

async function testStartsLazilyAndSendsOnlyTheLatestPendingDocumentAfterTheActiveJob() {
  const { processDocument } = await import("./document-processing-client");
  expect(TestWorker.instances).toHaveLength(0);
  const first = processDocument(input("first"));
  const superseded = processDocument(input("superseded"));
  const rejected = expect(superseded).rejects.toMatchObject({ name: "AbortError" });
  const latest = processDocument(input("latest"));
  await rejected;
  const worker = TestWorker.instances[0];
  expect(worker.requests.map(({ input }) => input.markdown)).toEqual(["first"]);
  const firstResult = worker.complete();
  await expect(first).resolves.toBe(firstResult);
  expect(worker.requests.map(({ input }) => input.markdown)).toEqual(["first", "latest"]);
  const latestResult = worker.complete(1);
  await expect(latest).resolves.toBe(latestResult);
  expect(TestWorker.instances).toHaveLength(1);
}

async function testRejectsCancelledActiveWorkAndWaitsForItBeforeDispatchingAReplacement() {
  const { processDocument } = await import("./document-processing-client");
  const controller = new AbortController();
  const first = processDocument(input("old"), controller.signal);
  const rejected = expect(first).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await rejected;
  const latest = processDocument(input("new"));
  const worker = TestWorker.instances[0];
  expect(worker.requests).toHaveLength(1);
  worker.complete();
  expect(worker.requests).toHaveLength(2);
  const result = worker.complete(1);
  await expect(latest).resolves.toBe(result);
  expect(worker.terminated).toBe(false);
}

async function testDoesNotDispatchCancelledQueuedWorkOrStartAWorkerForAnAbortedRequest() {
  const { processDocument } = await import("./document-processing-client");
  const controller = new AbortController();
  controller.abort();
  await expect(processDocument(input("cancelled"), controller.signal)).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(TestWorker.instances).toHaveLength(0);
  const first = processDocument(input("first"));
  const pendingController = new AbortController();
  const pending = processDocument(input("pending"), pendingController.signal);
  const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
  pendingController.abort();
  await rejected;
  TestWorker.instances[0].complete();
  await first;
  expect(TestWorker.instances[0].requests).toHaveLength(1);
}

async function testRecoversAfterASynchronousWorkerTransportFailure() {
  const { processDocument } = await import("./document-processing-client");
  vi.spyOn(TestWorker.prototype, "postMessage").mockImplementationOnce(() => {
    throw new DOMException("Could not clone request", "DataCloneError");
  });
  await expect(processDocument(input("first"))).rejects.toThrow(/worker/i);
  expect(TestWorker.instances[0].terminated).toBe(true);
  const retry = processDocument(input("retry"));
  const result = TestWorker.instances[1].complete();
  await expect(retry).resolves.toBe(result);
}

async function testReportsGenerationErrorsWithoutPoisoningTheNextDocument() {
  const { processDocument } = await import("./document-processing-client");
  const first = processDocument(input("bad"));
  const rejected = expect(first).rejects.toThrow("Font loading failed");
  const next = processDocument(input("good"));
  const worker = TestWorker.instances[0];
  worker.dispatchEvent(
    new MessageEvent("message", {
      data: { id: worker.requests[0].id, error: "Font loading failed" },
    }),
  );
  await rejected;
  const result = worker.complete(1);
  await expect(next).resolves.toBe(result);
}

function registerRejectsAllWorkOnSAndRecreatesTheWorkerOnRetryTests() {
  it.each(["error", "messageerror"])(
    "rejects all work on %s and recreates the worker on retry",
    async (event) => {
      const { processDocument } = await import("./document-processing-client");
      const first = processDocument(input("first"));
      const pending = processDocument(input("pending"));
      const rejected = [
        expect(first).rejects.toThrow(/worker/i),
        expect(pending).rejects.toThrow(/worker/i),
      ];
      const failed = TestWorker.instances[0];
      failed.dispatchEvent(new Event(event));
      await Promise.all(rejected);
      expect(failed.terminated).toBe(true);
      const retry = processDocument(input("retry"));
      expect(TestWorker.instances).toHaveLength(2);
      const result = TestWorker.instances[1].complete();
      await expect(retry).resolves.toBe(result);
    },
  );
}
