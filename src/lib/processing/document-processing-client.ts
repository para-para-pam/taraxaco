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

function dispatch(job: Job) {
  active = job;
  try {
    if (!worker) {
      worker = new Worker(new URL("./document-processing.worker.ts", import.meta.url), {
        type: "module",
        name: "document-processing",
      });
      worker.addEventListener("message", (event: MessageEvent<ProcessingResponse>) => {
        const response = event.data;
        if (!active || response.id !== active.id) return;
        const completed = active;
        active = undefined;
        completed.detach();
        if ("error" in response) completed.reject(new Error(response.error));
        else completed.resolve(response.result);
        const next = pending;
        pending = undefined;
        if (next) dispatch(next);
      });
      worker.addEventListener("error", failWorker);
      worker.addEventListener("messageerror", failWorker);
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
      // Running synchronous work cannot be interrupted without losing font
      // caches. Keep its slot occupied until its response arrives.
    }
    signal?.addEventListener("abort", cancel, { once: true });
    if (active) {
      pending?.detach();
      pending?.reject(aborted());
      pending = job;
    } else dispatch(job);
  });
}
