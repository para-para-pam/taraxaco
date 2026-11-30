// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { build } from "vite";

afterEach(() => vi.unstubAllEnvs());

it("keeps startup and deferred editor chunks within their size budgets", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const result = await build({ logLevel: "silent", build: { write: false, watch: null } });
  const outputs = Array.isArray(result) ? result : [result];
  const chunks = outputs.flatMap((output) => {
    if (!("output" in output)) throw new Error("Expected a completed client build");
    return output.output.filter((item) => item.type === "chunk");
  });
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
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
  const initialFiles = new Set<string>();
  function include(fileName: string) {
    if (initialFiles.has(fileName)) return;
    const chunk = byName.get(fileName);
    if (!chunk) return;
    initialFiles.add(fileName);
    chunk.imports.forEach(include);
  }
  chunks.filter((chunk) => chunk.isEntry).forEach((chunk) => include(chunk.fileName));
  expect(initialFiles.size).toBeGreaterThan(0);
  for (const name of initialFiles) {
    for (const id of Object.keys(byName.get(name)!.modules)) {
      expect(id, "Document engines must remain lazy").not.toMatch(
        /node_modules[\\/](?:@codemirror[\\/]|@uiw[\\/]react-codemirror[\\/]|pdfmake[\\/]|pdfjs-dist[\\/])/,
      );
    }
  }
  const initialBytes = [...initialFiles].reduce(
    (bytes, name) => bytes + Buffer.byteLength(byName.get(name)!.code),
    0,
  );
  expect(initialBytes).toBeLessThan(600_000);
}, 30_000);
