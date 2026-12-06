# Testing

Use the existing testing stack:

- Vitest for unit tests
- React Testing Library for component tests

Test setup, shared Markdown fixtures, and the PDF harness live in `src/testing/`.
Colocate tests with their modules; application workflow tests spanning features live
in `src/app/`. `src/testing/architecture.test.ts` verifies production import boundaries,
including aliases, relative paths, re-exports, and literal dynamic imports.

Run `pnpm check` for type checks, lint, React Doctor, all Vitest tests, and the production build.
Run `pnpm check:react` to check React Doctor diagnostics independently. It scans the full
project and fails on warnings or errors. The CLI is pinned in development dependencies;
telemetry and the remote score request are disabled, while diagnostic checks remain enabled.
Run `pnpm fmt:check` for formatting. Playwright is not currently installed or configured;
use the browser checks below for manual end-to-end verification.

In test mode, the application build configuration uses only the committed
`.env.test` fixtures, so deployment environment variables cannot change test UI
expectations. Environment-loader tests isolate shell values separately and still
verify that shell variables override mode-specific files in production.

`build/client-bundle.test.ts` runs an in-memory production build and checks both
the entry-chunk budget and the total initial JavaScript import graph. It also
includes shared runtime chunks in the startup total. This build test runs in a
Node environment; component tests continue to use JSDOM.
The same test caps chunks containing CodeMirror at 500,000 bytes and checks that
editor and PDF engines stay outside the initial static import graph.

The build regression test also excludes Markdown parsing and pdfmake from every
main-thread chunk. It runs the emitted application worker without a DOM, adapting
only message transport and bundled-font reads to Node's worker threads, then
inspects the real PDF and cloned heading metadata. This catches worker-incompatible
dependency exports that JSDOM component tests cannot detect. Client tests cover
bounded scheduling, cancellation, generation failures, transport failures, and
worker recreation. The PDF.js worker remains separate.

Never remove or weaken existing tests simply to accommodate an implementation.

Use the `test-driven-development` skill for behavioral changes when appropriate.

## Unit tests

Prioritize testing:

- Markdown parsing and transformations
- Document and theme configuration
- Table of contents generation
- PDF export preparation
- Local persistence
- Error handling

## Component tests

Test:

- Editor interactions and preview updates
- Theme selection and document settings
- Markdown import via file picker
- Markdown import via drag and drop
- Unsupported-file and failed-read handling
- Download actions
- Export interactions
- Error and empty states

## Manual checks

The on-screen preview is the same PDF that Download saves, so there is no separate visual diff against another renderer.

Main workflow:

1. Open the application
2. Enter Markdown (or import a `.md` file via picker / drag and drop)
3. Verify the live preview
4. Change document settings
5. Export the document
6. Verify the resulting PDF

Edge cases: empty documents, large documents, malformed Markdown, long code blocks, wide tables, missing images, special characters and Unicode, unsupported dropped files.
