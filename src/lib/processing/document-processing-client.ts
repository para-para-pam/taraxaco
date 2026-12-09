import type { PdfDefinitionInput } from "@/lib/pdf/markdown-to-pdf-definition";
import type { ProcessedDocument, ProcessingResponse } from "./document-processing-protocol";

interface Job {
  id: number;
  input: PdfDefinitionInput;
  resolve: (result: ProcessedDocument) => void;
  reject: (error: unknown) => void;
  detach: () => void;
}

let worker: Worker | undefined;
let active: Job | undefined;
let pending: Job | undefined;
let nextId = 0;

const aborted = () =>
  new DOMException("Document processing superseded or cancelled.", "AbortError");

function failWorker() {
  worker?.terminate();
  worker = undefined;
  const error = new Error("Document processing worker failed. Try editing the document to retry.");
  for (const job of [active, pending]) {
    job?.detach();
    job?.reject(error);
  }
  active = pending = undefined;
}

function dispatchPending() {
  const next = pending;
  pending = undefined;
  if (next) dispatch(next);
}

function dispatch(job: Job) {
  active = job;
  try {
    if (!worker) {
      worker = new Worker(new URL("./document-processing.worker.ts", import.meta.url), {
        type: "module",
        name: "document-processing",
      });
      const owner = worker;
      worker.addEventListener("message", (event: MessageEvent<ProcessingResponse>) => {
        const response = event.data;
        if (worker !== owner || !active || response.id !== active.id) return;
        const completed = active;
        active = undefined;
        completed.detach();
        if ("error" in response) completed.reject(new Error(response.error));
        else completed.resolve(response.result);
        dispatchPending();
      });
      const onFailure = () => {
        if (worker === owner) failWorker();
      };
      worker.addEventListener("error", onFailure);
      worker.addEventListener("messageerror", onFailure);
    }
    worker.postMessage({ id: job.id, input: job.input });
  } catch {
    failWorker();
  }
}

export function processDocument(
  input: PdfDefinitionInput,
  signal?: AbortSignal,
): Promise<ProcessedDocument> {
  if (signal?.aborted) return Promise.reject(aborted());
  return new Promise((resolve, reject) => {
    const job: Job = {
      id: ++nextId,
      input,
      resolve,
      reject,
      detach: () => signal?.removeEventListener("abort", cancel),
    };
    function cancel() {
      job.detach();
      job.reject(aborted());
      if (pending === job) pending = undefined;
      if (active === job) {
        // pdfmake is synchronous: terminating its worker is the only way to
        // stop obsolete layout instead of blocking the newest document on it.
        worker?.terminate();
        worker = undefined;
        active = undefined;
        dispatchPending();
      }
    }
    signal?.addEventListener("abort", cancel, { once: true });
    if (active) {
      pending?.detach();
      pending?.reject(aborted());
      pending = job;
    } else dispatch(job);
  });
}
