# Testing

Use the existing testing stack:

- Vitest for unit tests
- React Testing Library for component tests

Test setup, shared Markdown fixtures, and the PDF harness live in `src/testing/`.
Colocate tests with their modules; application workflow tests spanning features live
in `src/app/`. `src/testing/architecture.test.ts` verifies production import boundaries,
including aliases, relative paths, re-exports, and literal dynamic imports.

The JSDOM setup supplies missing Range geometry methods with empty client rects
and a zero bounding rect so CodeMirror can measure text without throwing. These
fallbacks do not simulate browser layout. The real-editor contrast tests explicitly
exercise text-coordinate measurement rather than relying on an animation frame
to run before cleanup. Those editor tests monitor logged errors through rendering,
measurement, and cleanup, then restore the console. An injected measurement failure
verifies that CodeMirror's internally caught exceptions still fail the error check.
Actual cursor placement still requires a browser check.

Run `pnpm check` for type checks, lint, React Doctor, all Vitest tests, and the production build.
Run `pnpm check:react` to check React Doctor diagnostics independently. It scans the full
project and fails on warnings or errors. The script sets `CI=true` for React Doctor
so interactive terminals print the report and exit instead of waiting at its
post-scan menu. The CLI is pinned in development dependencies;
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

PDF test helpers inspect pages in batches of two, including text, operators,
fonts, and annotations. The build regression test writes emitted files in batches
of sixteen. Both use the test-only ordered `mapInBatches` helper, which waits for
the active batch to settle before reporting a failure and never starts another
batch after a failure. This lets callers safely destroy PDF tasks or remove
temporary build files. Returned page data and PDF.js caches still grow with the
document; batching limits in-flight work, not total retained results.

These limits were selected from local performance and memory measurements against
unbounded execution and p-limit at limits 1, 2, 4, 8, 16, and 32. Two-page batches
stayed within 10% of the fastest measured PDF inspection while substantially
reducing memory for operator/font inspection; sixteen-file batches were the
smallest file-write batch within that threshold. These are workload-specific
defaults, not universal optima. Benchmark scripts and generated fixtures are not
retained; correctness regressions cover ordering, concurrency, and cleanup.

Import regressions cover the shared single-read queue, replacement of pending
files, invalidation by edits or a new document, and recovery after failed reads.
PDF helper regressions verify that an active failed batch settles before task
destruction and that a teardown failure cannot mask the original PDF error.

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
