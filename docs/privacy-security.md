# Privacy and Security

Privacy is a fundamental product requirement. Security must not be sacrificed for Markdown rendering compatibility.

## Data handling

- Never send user documents or Markdown content to external services.
- Local file import (file picker or drag and drop) is allowed: files are read in the browser only.
- Never introduce a backend or cloud storage without explicit user approval.
- Do not introduce authentication.
- Do not collect document contents in analytics or error-reporting systems.
- Do not transmit personal document information through third-party APIs.
- Do not introduce tracking scripts without explicit approval.

## Markdown security

Markdown content is untrusted input — including text typed in the editor and content loaded from local files.

- Do not inject raw Markdown HTML. PDF output and the accessible preview omit raw HTML nodes; the accessible preview constructs semantic React elements from supported Markdown nodes.
- Prevent arbitrary script execution.
- Share `src/lib/pdf/safe-pdf-url.ts` for external link validation: allow HTTP, HTTPS, and mailto; resolve fragment links through known heading destinations. Render rejected links as plain text.
- Treat imported Markdown files as untrusted input.
- Do not introduce unnecessary HTML injection capabilities.

## Local resources and persistence

- Render only validated embedded base64 PNG/JPEG document images; use the local placeholder for remote, invalid, or unsupported image sources. Never fetch document images.
- Loading app chunks, bundled fonts, and workers from the app host is required; those requests must not contain document contents.
- Document autosave uses IndexedDB; preferences use localStorage. See [architecture.md](architecture.md#state-and-persistence) for storage failure and migration rules.
- Opening an external link is a user action; parsing and preview generation must not visit it.

## PDF renderer and security updates

The preview uses `@embedpdf/engine`'s local engine, with a bundled same-origin worker
and an explicit Vite asset URL for `@embedpdf/engine-runtime-wasm32`'s binary. Only
generated PDF bytes are passed to it. PDF parsing and rasterization run in that
worker; the main thread only paints its RGBA output. The cloud engine is not used.
Default fallback-font registration and image-encoder workers are disabled; the
PDFs already contain the app's local fonts. Document links and image URLs are not
passed to the renderer as resources to fetch. The engine does not execute PDF
scripts. Closing the last preview document destroys the engine.

Security maintenance was reviewed on December 7, 2026:

- EmbedPDF accepts private reports at `security@embedpdf.com`, as described in its
  [security policy](https://github.com/embedpdf/embed-pdf-viewer/blob/v3.6.0/SECURITY.md).
- Its [daily upstream mirror](https://github.com/embedpdf/runtime/blob/d70edea379fbd6e40cd4748d0ee7029e72bbe00e/.github/workflows/upstream-mirror.yml)
  reports missing PDFium commits and warns about likely security fixes. It does
  not merge or publish updates automatically.
- The [upstream synchronization playbook](https://github.com/embedpdf/runtime/blob/d70edea379fbd6e40cd4748d0ee7029e72bbe00e/docs/embedpdf/upstream-sync.md)
  calls for synchronization for every release shipping PDFium and a release when
  a likely security fix is flagged. Its release gate rejects upstream omissions
  older than two days. A documented override requires a reason and cherry-picking
  the likely security fixes. These are upstream's published procedures, not an
  independent audit or a guaranteed security-fix deadline.
- The installed 3.6.0 release's [runtime manifest](https://github.com/embedpdf/embed-pdf-viewer/blob/v3.6.0/packages/engine/runtime/engine-runtime-build.json)
  pins fork revision `d70edea379fbd6e40cd4748d0ee7029e72bbe00e`, based on PDFium upstream
  `2f366eae34dfecae3265b88eed906d21688407ca` from December 2, 2026. Runtime build
  downloads are SHA-256 checked by upstream's build scripts; pnpm locks the
  published packages by integrity.

For upgrades, keep `@embedpdf/engine`, `@embedpdf/engine-runtime-wasm32`, and the
test-only `@embedpdf/engine-runtime` on matching releases. Review the release's
runtime manifest and security notes, run `pnpm audit` and `pnpm check`, verify the
local worker/WASM build in a browser, then rebuild and redeploy. A browser update
alone does not update the WASM shipped by this app, and a clean npm audit does not
establish that every issue in compiled PDFium has been fixed.
