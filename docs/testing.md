# Testing

Use the existing testing stack:

- Vitest for unit tests
- React Testing Library for component tests

Test files run in parallel through two projects in `vite.config.ts`:

- `unit` uses `vmThreads` for unit and component tests. Worker and JSDOM setup
  can be reused while test files keep isolated module, global, and DOM state.
  Vitest recycles VM workers after a 512 MB JavaScript-heap threshold; this is
  not a hard cap on total process memory or PDFium WASM allocations.
- `build` runs `build/client-bundle.test.ts` in an isolated `forks` worker with
  the Node environment. Vite/Rolldown's native plugin bindings reject options
  created inside a VM realm, so this test needs a normal Node process.

Keep `isolate: true`; VM pools inherently isolate files, while the fork project
uses this setting explicitly. Tests within a file remain sequential because
many share mocks, fake timers, storage, or PDF runtime state. Both projects run
through `pnpm test:run` and `pnpm check`. The default concurrency is four workers,
limited to the number of available CPUs on smaller machines, shared across both
projects. Override it for comparisons with `pnpm test:run --maxWorkers=5`.
Avoid forcing `--pool=vmThreads` across the whole
suite, since that also overrides the build project's required fork pool.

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

Zoom regressions control animation frames to verify that resize notifications
publish after observer delivery, coalesce to the latest width, and cancel on
viewport replacement, detachment, or unmount. JSDOM cannot reproduce native resize
delivery loops; also check settings toggles, pane resizing, and responsive layout
changes in a browser, including Vite's forwarded window-error log.

For the scrollbar regression, use a one-page A4 portrait document with classic
(non-overlay) scrollbars. Resize the preview so the page plus padding nearly fills
its height, then scroll, resize the pane, and switch between 100% and Fit width.
The PDF must stay visible and downloadable without repeated width changes or a
maximum-update-depth error. A 600 × 820 px scroll viewport (600 × 868 px preview
pane including its toolbar) with 16 px scrollbars reproduced the crash before the
stable-gutter fix. JSDOM does not model this feedback loop; verify it in a browser.

Run `pnpm check` for type checks, lint, Fallow, React Doctor, all Vitest tests, and the production build.
Run `pnpm check:react` to check React Doctor diagnostics independently. It scans the full
project and fails on warnings or errors. The script sets `CI=true` for React Doctor
so interactive terminals print the report and exit instead of waiting at its
post-scan menu. The CLI is pinned in development dependencies;
telemetry and the remote score request are disabled, while diagnostic checks remain enabled.
Run `pnpm fmt:check` for formatting. Playwright is not currently installed or configured;
use the browser checks below for manual end-to-end verification.

Run `pnpm check:fallow` for the Fallow gate alone, or `pnpm exec fallow` for
the detailed report. Fallow is pinned in development dependencies so local and CI
checks use the same analyzer version. Its policy lives in `.fallowrc.json`:

- Fail on unused files, exports, types, or runtime dependencies; unresolved
  imports, unlisted dependencies, import cycles, and boundary violations. Parser
  failures also fail the check rather than silently skipping source.
- Fail when a function exceeds cyclomatic complexity 20 or cognitive complexity 15.
- Fail when duplication exceeds 1%. A clone must span at least 10 lines and
  100 tokens to count. Fallow's default test/mock exclusions remain enabled.
- Report unused development/optional dependencies and CRAP risk scores of 30 or
  higher as warnings. CRAP uses estimated coverage unless coverage data is supplied.
- Keep function-length suggestions above 60 lines, historical coupling, health
  scores, and refactoring targets advisory. A target count alone never fails the check.

Other rule severities retain Fallow's defaults. Do not add `--fail-on-issues` or
`--ci` to this command: those switches would turn advisory findings below the
configured gates into failures. Use explicit rule severities and thresholds to
change this policy; no baseline hides the remaining refactoring recommendations.

The `.fallowrc.json` configuration includes `build/`, which contains maintained
build-tooling source rather than generated output; Fallow excludes that directory
by default. Keep it included so build-only dependencies and type consumers are
analyzed.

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
worker recreation, interruption of cancelled active work, and isolation from late
events from retired workers. A build regression starts the real emitted worker
on a large document, cancels three successive generations after they start, then
verifies that the latest large document produces a readable PDF with H2 section
pagination enabled (roughly 10,000 source lines and 2,500 PDF pages). The
EmbedPDF/PDFium renderer worker remains separate. The build test also verifies
that the deferred preview references its emitted worker and a valid WASM asset.

PDF test helpers inspect the actual generated PDFs through EmbedPDF's matching
WASM runtime, including text positions, fonts, image dimensions, named destinations,
and link annotations. The test-only `pdf-inspection` adapter closes native page and
text handles after every read and frees document memory on destruction. Page reads
are scheduled in batches of two. The build regression test writes emitted files in batches
of sixteen. Both use the test-only ordered `mapInBatches` helper, which waits for
the active batch to settle before reporting a failure and never starts another
batch after a failure. This lets callers safely destroy PDF tasks or remove
temporary build files. The PDF harnesses share `readPdfPages` for batched reads
and cleanup on inspection failure. Returned page data and PDFium document state still grow with the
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
The inspection adapter separates destination, text, annotation, and image reads
while keeping native page/text handle cleanup inside each page read. Preview
rendering tests use shared document/viewport fixtures and explicitly controlled
promises so cancellation, context loss, and replacement ordering stay visible in
their assertions.

Preview regressions also hold neighboring raster tasks unresolved while checking
that the visible viewport becomes ready, scroll away from an unfinished page,
and return to pages whose canvases were released. Scheduling tests exercise
sustained edits in both line-heavy and character-heavy documents, the quiet
period, immediate clearing, and the normal small-document update cadence.

Never remove or weaken existing tests simply to accommodate an implementation.

Use the `test-driven-development` skill for behavioral changes when appropriate.

## Test pool benchmark (2026-12-07)

Compared the previous all-forks configuration with the mixed VM/fork projects
on Node 26.13.1, eight available logical CPUs, and 16 GiB RAM. Three full-suite
runs per configuration used `--maxWorkers=4`, in forks/mixed/mixed/forks/forks/mixed
order, without overlapping runs. Vitest reported 67 files and 481 passing tests
in every run. OS caches were not cleared between runs.

- Forks: 19.72, 20.69, 19.39 seconds; median 19.72 seconds.
- Mixed: 7.49, 7.18, 7.62 seconds; median 7.49 seconds, a 62% reduction.

A temporary two-file probe used the same process and thread with one VM worker.
Both files started with fresh module state, DOM, localStorage, a custom global,
and an unmocked `Date.now`, despite the preceding file mutating all five.
The probe files were removed after verification. These local timings are not a
CI performance guarantee; rerun the comparison when changing pools or upgrading
Vitest, JSDOM, Node, or the native PDF/build dependencies.

## Worker limit benchmark (2026-12-07)

Using the mixed VM/fork projects on the same Node 26.13.1 machine with eight
available logical CPUs and 16 GiB RAM, compared `--maxWorkers=1` through `8`.
Three interleaved sweeps ran every setting, followed by four additional runs
each for the two fastest candidates, four and five workers. Runs were sequential,
OS caches were not cleared, and isolation and the VM memory threshold stayed
unchanged. All 32 full-suite runs passed all 67 files and 481 tests.

Vitest-reported duration, median (minimum–maximum), in seconds:

- 1 worker: 21.53 (21.41–23.62), three runs.
- 2 workers: 11.94 (11.68–12.00), three runs.
- 3 workers: 8.84 (8.77–9.67), three runs.
- 4 workers: 7.98 (7.82–8.74), seven runs.
- 5 workers: 7.85 (7.65–9.26), seven runs.
- 6 workers: 8.35 (7.23–10.06), three runs.
- 7 workers: 8.28 (7.97–9.17), three runs.
- 8 workers: 10.27 (8.62–10.48), three runs.

Selected four workers: its median was within 1.7% of the fastest setting, five,
with a smaller range and median absolute deviation (0.03 versus 0.20 seconds).
This favors consistent throughput and lower concurrency when timings are close.
Its median was about 4% faster than the previous automatic seven-worker default
on this machine. `vite.config.ts` caps the default at four or the available CPU
count, whichever is smaller; CLI overrides remain available. These local samples
do not establish the optimum for CI hardware. Repeat the sweep when the test
workload, hardware, runtime, or test dependencies change substantially.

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

## First-preview performance check (2026-12-07)

Compared sequential initialization with parallel renderer warm-up using production
builds of the same EmbedPDF migration. Three interleaved trials per build used six
fresh loopback origins (ports 5320–5325), empty workspace storage, and cold HTTP
asset caches in the in-app browser at its default 1280 × 720 viewport. The temporary
static server served both builds with Brotli quality 4; there was no network or CPU
throttling. OS caches and browser process/JIT state were not reset between trials.

The fixed one-page Markdown fixture included headings, bold/italic text, an HTTPS
link, a two-column table, a footnote, and a JavaScript code block. After opening a
new empty document, the fixture was filled into the editor. Temporary HTML-only
instrumentation started on the first nonempty editor DOM mutation and stopped two
animation frames after the first active raster canvas appeared. This measures an
input-to-first-paint opportunity, including application debounce and preview lazy
loading, rather than navigation time or a browser paint trace. It emits timings
locally into an output element; no document data leaves the browser.

- Sequential trials: 721, 776, 816 ms; median 776 ms.
- Parallel warm-up trials: 648, 683, 675 ms; median 675 ms.
- Median reduction: 101 ms (13%). This small local sample is not a WAN benchmark
  or a production performance guarantee.
- Worker resource timing confirmed renderer startup moved from 248–347 ms after
  generation worker startup to within 1–5 ms of it.
- All six previews rendered with Download PDF enabled and no console warnings or
  errors. A PDF download and clearing the editor were checked on the parallel build.
- Both builds emitted identical PDFium WASM bytes (SHA-256
  `dde08fd23e7852d8b83748feffb10c806106eb2f4be883733789a996f12dd01c`).

Production delivery was checked at `https://taraxaco.pages.dev/`: HTML and deployed
JavaScript responses returned `Content-Encoding: br`; hashed assets returned
`Cache-Control: public, max-age=31536000, immutable`. That deployment still uses
PDF.js, so delivery of the new EmbedPDF WASM cannot be verified until a build with
the migration is deployed. Recheck the emitted WASM URL for `Content-Encoding: br`,
`Content-Type: application/wasm`, and immutable caching after deployment. No
production deployment or persistent performance instrumentation was added.
