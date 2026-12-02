import { processDocument } from "./process-document";
import type { ProcessingRequest, ProcessingResponse } from "./document-processing-protocol";

// The client dispatches one job at a time, including across asynchronous font loads.
self.addEventListener("message", async (event: MessageEvent<ProcessingRequest>) => {
  const { id, input } = event.data;
  let response: ProcessingResponse;
  try {
    response = { id, result: await processDocument(input) };
  } catch (error) {
    response = {
      id,
      error: error instanceof Error ? error.message : "Could not process the document.",
    };
  }
  self.postMessage(response);
});
