import { readFileSync } from "node:fs";
import { afterEach, beforeEach, vi } from "vitest";

/** Replace asset transport only; reject requests outside our bundled PDF fonts. */
export async function fetchLocalPdfFont(input: RequestInfo | URL): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!/^\/src\/assets\/fonts\/(Roboto|LiberationSerif|LiberationMono)-[A-Za-z]+\.ttf$/.test(url))
    throw new Error(`Unexpected resource: ${url}`);
  const filename = url.split("/").at(-1)!;
  return new Response(new Uint8Array(readFileSync(`src/assets/fonts/${filename}`)));
}

export function mockLocalPdfFonts() {
  let restore: () => void;
  beforeEach(() => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(fetchLocalPdfFont);
    restore = () => fetch.mockRestore();
  });
  afterEach(() => restore());
}
