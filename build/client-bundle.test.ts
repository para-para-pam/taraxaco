// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { build } from "vite";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { once } from "node:events";
import { appConstants } from "../src/config/app-constants.ts";
import { openPdfInspection } from "../src/testing/pdf-inspection.ts";
import { mapInBatches } from "../src/testing/map-in-batches.ts";

async function buildClient() {
  vi.stubEnv("NODE_ENV", "production");
  const result = await build({ logLevel: "silent", build: { write: false, watch: null } });
  const outputs = Array.isArray(result) ? result : [result];
  return outputs.flatMap((output) => {
    if (!("output" in output)) throw new Error("Expected a completed client build");
    return output.output;
  });
}

let files: Awaited<ReturnType<typeof buildClient>>;
beforeAll(async () => {
  files = await buildClient();
}, 30_000);
afterAll(() => vi.unstubAllEnvs());

it("keeps startup and deferred editor chunks within their size budgets and document processing off the main thread", () => {
  const chunks = files.filter((file) => file.type === "chunk");
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  for (const chunk of chunks) {
    for (const id of Object.keys(chunk.modules)) {
      expect(
        id,
        "Markdown parsing and pdfmake must execute only in the application worker",
      ).not.toMatch(/node_modules[\\/](?:pdfmake|remark-parse|remark-gfm|unified)[\\/]/);
    }
  }
  const editorChunks = chunks.filter((chunk) =>
    Object.keys(chunk.modules).some((id) =>
      /node_modules[\\/](?:@codemirror|@uiw[\\/]react-codemirror)[\\/]/.test(id),
    ),
  );
  expect(editorChunks.length).toBeGreaterThan(0);
  for (const chunk of editorChunks) {
    expect(Buffer.byteLength(chunk.code), chunk.fileName).toBeLessThan(500_000);
  }
  for (const chunk of chunks.filter((chunk) => chunk.isEntry)) {
    expect(Buffer.byteLength(chunk.code)).toBeLessThan(500_000);
  }
  const initialFiles = initialChunkFiles(chunks, byName);
  expect(initialFiles.size).toBeGreaterThan(0);
  for (const name of initialFiles) {
    for (const id of Object.keys(byName.get(name)!.modules)) {
      expect(id, "Document engines must remain lazy").not.toMatch(
        /node_modules[\\/](?:@codemirror[\\/]|@uiw[\\/]react-codemirror[\\/]|pdfmake[\\/]|@embedpdf[\\/])/,
      );
    }
  }
  const initialBytes = [...initialFiles].reduce(
    (bytes, name) => bytes + Buffer.byteLength(byName.get(name)!.code),
    0,
  );
  expect(initialBytes).toBeLessThan(600_000);
});

it("ships the local PDFium worker and a valid WASM binary referenced by the preview", () => {
  const worker = files.find((file) => /embedpdf-worker-.*\.js$/.test(file.fileName));
  const wasm = files.find((file) => /embedpdf-.*\.wasm$/.test(file.fileName));
  expect(worker, "The preview worker must be served by this build").toBeDefined();
  expect(wasm, "PDFium WASM must be served by this build").toBeDefined();
  if (!wasm || wasm.type !== "asset") throw new Error("Missing local WASM asset");
  const bytes = typeof wasm.source === "string" ? Buffer.from(wasm.source) : wasm.source;
  expect([...bytes.slice(0, 4)]).toEqual([0, 97, 115, 109]);
  const preview = files.find(
    (file) => file.type === "chunk" && file.fileName.includes("pdf-document-preview-"),
  );
  if (!preview || preview.type !== "chunk") throw new Error("Missing deferred preview");
  expect(preview.code).toContain(path.basename(worker!.fileName));
  expect(preview.code).toContain(path.basename(wasm.fileName));
});

it("runs the shipped processing worker without a DOM and returns the PDF and accessible document", async () => {
  const entry = files.find((file) => /document-processing\.worker-.*\.js$/.test(file.fileName));
  expect(entry, "The application must ship a dedicated processing worker").toBeDefined();
  const directory = await mkdtemp(path.join(tmpdir(), "taraxaco-worker-"));
  let worker: Worker | undefined;
  try {
    await writeBuildFiles(directory);
    // Run the actual emitted browser worker with no DOM. Only message transport
    // and local font asset transport are adapted to Node's worker environment.
    worker = createProcessingWorker(directory, entry!.fileName);
    const [ready] = await once(worker, "message");
    expect(ready).toEqual({ ready: true });
    const response = once(worker, "message");
    worker.postMessage({
      id: 1,
      input: {
        markdown: "# Worker &amp; PDF\n\nBody[^n].\n\n[^n]: Local footnote with `code`.",
        paperSize: "a4",
        orientation: "portrait",
        margins: appConstants.document.defaults.margins,
        styles: appConstants.document.defaults.styles,
      },
    });
    const [message] = await response;
    expect(message.error).toBeUndefined();
    expect(message.id).toBe(1);
    expect(message.result.blob.type).toBe("application/pdf");
    const heading = message.result.document.tree.children[0];
    expect(message.result.document.structure.headingIds.get(heading)).toBe("heading-worker-pdf");
    const pdf = await openPdfInspection(new Uint8Array(await message.result.blob.arrayBuffer()));
    try {
      const page = await pdf.readPage(1);
      expect(page.text).toContain("Worker & PDF");
      expect(page.text).toContain("Local footnote with code");
    } finally {
      await pdf.destroy();
    }
  } finally {
    await worker?.terminate();
    await rm(directory, { recursive: true, force: true });
  }
}, 30_000);

it("cancels running large-document workers and renders the latest document after repeated edits", async () => {
  const entry = files.find((file) => /document-processing\.worker-.*\.js$/.test(file.fileName));
  if (!entry) throw new Error("Missing document processing worker");
  const directory = await mkdtemp(path.join(tmpdir(), "taraxaco-cancellation-"));
  const Adapter = createWorkerAdapter(directory, entry.fileName);
  try {
    await writeBuildFiles(directory);
    vi.resetModules();
    vi.stubGlobal("Worker", Adapter);
    await exerciseRepeatedCancellation(Adapter.instances);
  } finally {
    await Promise.all(Adapter.instances.map((worker) => worker.terminate()));
    vi.unstubAllGlobals();
    await rm(directory, { recursive: true, force: true });
  }
}, 30_000);

function createWorkerAdapter(directory: string, entryFile: string) {
  return class ProcessingWorkerAdapter extends EventTarget {
    static instances: ProcessingWorkerAdapter[] = [];
    readonly worker = createProcessingWorker(directory, entryFile, true);
    readonly ready = once(this.worker, "message");
    readonly started = new Promise<void>((resolve) => {
      this.worker.on("message", (data) => {
        if (data.started) resolve();
        else if (!data.ready) this.dispatchEvent(new MessageEvent("message", { data }));
      });
    });
    termination: Promise<number> | undefined;
    constructor() {
      super();
      ProcessingWorkerAdapter.instances.push(this);
      this.worker.on("error", () => this.dispatchEvent(new Event("error")));
    }
    async postMessage(value: unknown) {
      try {
        await this.ready;
        this.worker.postMessage(value);
      } catch {
        this.dispatchEvent(new Event("error"));
      }
    }
    terminate() {
      return (this.termination ??= this.worker.terminate());
    }
  };
}

function largeProcessingInput() {
  const markdown = Array.from(
    { length: 2499 },
    (_, i) => `## Section ${i}\n\nParagraph with **bold** and ordinary text.\n`,
  ).join("\n");
  return {
    markdown,
    startH2OnNewPage: false,
    paperSize: "a4" as const,
    orientation: "portrait" as const,
    margins: { ...appConstants.document.defaults.margins },
    styles: { ...appConstants.document.defaults.styles },
  };
}

async function exerciseRepeatedCancellation(
  workers: InstanceType<ReturnType<typeof createWorkerAdapter>>[],
) {
  const input = largeProcessingInput();
  const { markdown } = input;
  // The client is checked by the browser TS project; load it at runtime in
  // this build test's separate Node TS project.
  const clientPath = "../src/lib/processing/document-processing-client.ts";
  const {
    processDocument,
  }: {
    processDocument: (request: typeof input, signal?: AbortSignal) => Promise<{ blob: Blob }>;
  } = await import(clientPath);
  for (let edit = 0; edit < 3; edit++) {
    const controller = new AbortController();
    const obsolete = processDocument(
      { ...input, markdown: `${markdown}\nEdit ${edit}` },
      controller.signal,
    );
    const rejected = expect(obsolete).rejects.toMatchObject({ name: "AbortError" });
    const running = workers[edit];
    await running.started;
    controller.abort();
    await rejected;
    expect(running.termination).toBeDefined();
    await running.termination;
  }
  const latest = await processDocument({
    ...input,
    startH2OnNewPage: true,
    markdown: `# Latest edit\n\n${markdown}\n\nFinal sentinel.`,
  });
  expect(workers).toHaveLength(4);
  await expectLatestLargePdf(latest.blob);
}

async function expectLatestLargePdf(blob: Blob) {
  const pdf = await openPdfInspection(new Uint8Array(await blob.arrayBuffer()));
  try {
    expect(pdf.pageCount).toBeGreaterThanOrEqual(2499);
    expect((await pdf.readPage(1)).text).toContain("Latest edit");
    expect((await pdf.readPage(pdf.pageCount)).text).toContain("Final sentinel.");
  } finally {
    await pdf.destroy();
  }
}

type BuildChunk = Extract<Awaited<ReturnType<typeof buildClient>>[number], { type: "chunk" }>;
function initialChunkFiles(chunks: BuildChunk[], byName: Map<string, BuildChunk>) {
  const initialFiles = new Set<string>();
  function include(fileName: string) {
    if (initialFiles.has(fileName)) return;
    const chunk = byName.get(fileName);
    if (!chunk) return;
    initialFiles.add(fileName);
    chunk.imports.forEach(include);
  }
  chunks.filter((chunk) => chunk.isEntry).forEach((chunk) => include(chunk.fileName));

  return initialFiles;
}

function createProcessingWorker(directory: string, entryFile: string, notifyStart = false) {
  return new Worker(
    `
      const { parentPort } = require('node:worker_threads');
      const { readFile } = require('node:fs/promises');
      const path = require('node:path');
      globalThis.self = globalThis;
      globalThis.addEventListener = (_, handle) => parentPort.on('message', data => {
        if (${notifyStart}) parentPort.postMessage({ started: data.id });
        handle({ data });
      });
      globalThis.postMessage = data => parentPort.postMessage(data);
      globalThis.fetch = async url => {
        if (!String(url).startsWith('/assets/')) throw new Error('Unexpected font URL: ' + url);
        return new Response(await readFile(path.join(${JSON.stringify(directory)}, url)));
      };
      import(${JSON.stringify(pathToFileURL(path.join(directory, entryFile)).href)})
        .then(() => parentPort.postMessage({ ready: true }));
    `,
    { eval: true },
  );
}

async function writeBuildFiles(directory: string) {
  await writeFile(path.join(directory, "package.json"), '{"type":"module"}');
  await mapInBatches(files, 16, async (file) => {
    const target = path.join(directory, file.fileName);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.type === "chunk" ? file.code : file.source);
  });
}
