# Architecture

Feature-based organization adapted from [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md).
Keep application composition, feature ownership, and shared infrastructure separate.

## Directory conventions

- `src/app/` — application composition, responsive workspace, header/footer, mobile menu, and settings coordination
- `src/components/ui/` — shared shadcn/ui components
- `src/components/custom/` — custom components and primitives built with Base UI
- `src/features/` — editor, preview, and support; organize each into components, hooks, and utilities as needed
- `src/hooks/` — shared theme, media-query, and swipe hooks
- `src/stores/` — the shared document store consumed by the app, editor, and preview
- `src/types/` — dependency-free shared document types
- `src/lib/document/` — document persistence, geometry, metrics, and image placeholder
- `src/lib/markdown/` and `src/lib/pdf/` — React-independent processing and rendering engines
- `src/lib/processing/` — document worker, protocol, and scheduling client
- `src/config/` — application configuration and build-safe constants
- `src/testing/` — test setup, Markdown fixtures, PDF harness, and architecture checks

Create subdirectories only when they have contents. Colocate unit and component tests with
their modules; put cross-feature workflow tests in `src/app/`. Keep shared UI primitives
in their existing shadcn locations, including the configured `src/lib/utils.ts` helper.

## Dependency boundaries

- The application may import features and shared modules.
- Features may import their own modules and shared modules, never another feature or the application.
- Shared components, configuration, hooks, libraries, stores, types, and utilities must not import features or the application.
- Markdown/PDF engines must not import React, React DOM, Zustand, application stores, hooks, or components.
- Production modules must not import test utilities or test modules.

Import modules directly; do not introduce barrel exports. Preserve lazy imports for
CodeMirror, pdfmake, and PDF footnote layout. Keep preview and export using the same PDF blob.
The app-wide mobile menu belongs to the application layer because it composes editor actions,
theme controls, and support. Workspace pane layout also belongs to the application layer.

`src/testing/architecture.test.ts` enforces boundaries through Babel-parsed imports,
re-exports, and literal dynamic imports, resolving both `@/` aliases and relative paths.
It runs through the existing Vitest suite and `pnpm check`. Tests are excluded from the
production dependency graph; cross-feature tests may compose the real features.

## Architectural rules

- Reuse existing components before creating new ones.
- Prefer composition over unnecessary abstractions.
- Keep React components focused on presentation and user interaction.
- Keep Markdown processing independent of React.
- Keep local file import (read/validate Markdown files) independent of React UI where practical.
- Keep document rendering independent of the editor implementation.
- Keep PDF export logic independent of UI components.
- Separate domain logic from presentation logic.
- Avoid unnecessary global state management.
- Use browser APIs where they provide reliable native functionality.
- Avoid premature generalization and over-engineering.
- Remain modular without introducing unnecessary layers.

## State and persistence

### Application configuration

Import `appConfig` from `@/config/app-config` for application metadata, public environment
values, document defaults, preview/workspace settings, storage keys, and startup values.
The object and its nested configuration groups are frozen and typed as readonly. Copy
defaults before using them as mutable state or passing them to APIs that require mutable arrays.

Static settings live in the dependency-free `app-constants` module, which build tooling
can also import. Configuration does not depend on React, stores, or feature modules.
Document types live in `types/document`; rendering metrics, assets, conversion factors,
labels, and implementation constants stay with their owning modules.

Vite loads and validates the required display name, copyright owner, contact email, repository
URL, and preview update interval using Zod before serving or bundling. The interval is validated
as an integer from 50 to 1000 milliseconds. It injects an explicitly selected public build object containing those
values and the package version. Display metadata and the update interval remain available at
`appConfig.app.name`, `appConfig.app.copyrightOwner`, and `appConfig.preview.updateIntervalMs`. Automatic environment exposure is disabled; application
code consumes `appConfig.env`, rather than reading environment variables directly. Zod
and Node build helpers are development-only and are not imported by application code.

`appConfig.runtime.currentYear` is calculated when its browser module first runs. It stays
stable across React renders and remounts until the page reloads (or development HMR reloads
the module). The build never calculates this year. The pre-paint inline theme script receives
the same configured storage key through Vite's HTML transform, preserving theme startup.

- The shared Zustand document store owns editor content and document preferences; keep transient UI state in its owning component or hook.
- `lib/document/document-preferences` owns preference serialization and legacy
  localStorage parsing. `lib/document/debounced-writer` owns the ordered write
  queue; `document-persistence` owns IndexedDB access. The store coordinates
  hydration, migration, and persistence errors without mixing those storage
  implementations into its actions.
- Use localStorage for lightweight preferences; document autosave uses IndexedDB through `lib/document/document-persistence`.
- Never persist document content unnecessarily.
- Handle unavailable storage and storage quota errors gracefully.
- Keep queued autosaves independent of previous write failures. Preserve legacy recovery data until document and preference migration both succeed.
- Do not assume browser storage is permanent.
- Do not store sensitive information in URLs.
- Users must always be able to export their Markdown source independently of local persistence.

## TypeScript and code quality

- Use strict TypeScript.
- Prefer explicit interfaces and types for domain models.
- Avoid implicit `any`; use `unknown` where appropriate.
- Avoid unnecessary type assertions and non-null assertions where safer alternatives exist.
- Prefer immutable data transformations.
- Use descriptive names; keep functions focused.
- Avoid deeply nested conditional logic and premature abstractions.
- Remove unused code and dependencies.
- Do not disable TypeScript, linting, or test checks simply to make an implementation pass.

## React guidelines

- Use functional components and hooks.
- Keep components focused and reasonably small.
- Extract reusable logic into custom hooks when appropriate.
- Avoid unnecessary effects; do not use effects for calculations that can be derived during rendering.
- Avoid unnecessary state duplication.
- Use stable keys when rendering collections.
- Avoid unnecessary re-renders; use memoization only when there is a clear performance benefit.
- Keep expensive processing outside the main rendering thread when appropriate.

Follow the `vercel-react-best-practices` and `vercel-composition-patterns` skills when relevant.

## Performance

- Keep the initial JavaScript bundle reasonably small.
- Lazy-load optional heavy functionality.
- Avoid loading unnecessary syntax-highlighting languages.
- Avoid blocking the main thread with expensive operations.
- Keep Markdown parsing and PDF generation in the existing application worker.
- Avoid unnecessary parsing and rendering.
- Handle large documents without freezing the editor.
- Measure before introducing complex optimizations.

The PDF preview is imported only when there is nonempty Markdown. Its EmbedPDF/PDFium
renderer and accessible Markdown preview stay outside the initial workspace
bundle. Clearing the document releases the preview and resets export readiness.
Loading and chunk-failure messages keep the workspace usable while the preview
loads or if it cannot load.

Small documents keep the configured preview update cadence during typing.
Documents with at least 2,000 source lines or 100,000 characters instead wait
for a quiet period of at least 750 ms (or the configured interval if longer),
coalescing edits before starting expensive generation. Initial content renders
immediately; clearing cancels and releases the preview immediately.

The preview mounts only the visible page range plus one page above and below.
Visible pages rasterize first; neighboring pages start after the viewport is
painted. Readiness follows the current viewport, including when scrolling removes
an unfinished page, and never waits for buffered pages. Released canvases lose
their readiness entry, so returning to them gives the viewport priority again.

Fit-width zoom coalesces viewport resize notifications into the next animation
frame. Updating zoom during ResizeObserver delivery changes the PDF layout and
scrollbars, which can trigger another resize in the same frame. Replacing or
detaching the viewport cancels any queued zoom notification.
The preview viewport also reserves a stable scrollbar gutter. With classic
scrollbars, a nearly full-height page can otherwise alternate between overflowing
at the wider width and fitting at the narrower width, causing an update loop.

The PDF download helper stays lightweight: saving uses the PDF blob already
shown in the preview, while the application worker owns generation and loads its
font loader on demand. Keep CodeMirror, pdfmake, and footnote layout behind their existing lazy
boundaries. All chunks, fonts, the PDFium WASM binary, and its worker are served with the app;
document processing stays in the browser. Keep bundle-size warnings enabled so
future growth remains visible, including in deferred library chunks.

### Document processing worker

`lib/processing/document-processing-client` lazily starts one dedicated module
worker for Markdown parsing, document structure analysis, and the complete pdfmake
pipeline, including font preparation and footnote measurement. The worker retains
only the last parsed document, so changing settings reuses its tree and metadata.
It returns the PDF Blob and parsed document in one response. Heading and footnote
lookups use Maps that are structured-cloned with the tree, preserving node identity.
The accessible preview consumes that result without parsing on the main thread.

The client allows one active generation and one pending request; newer requests
replace pending ones. Abort signals reject obsolete requests and remove queued
work. Cancelling active generation terminates its worker, interrupting synchronous
Markdown/pdfmake work, and immediately dispatches any pending request to a fresh
worker. The next request never waits for obsolete generation to finish. This
discards that worker's font and parse caches; completed workers remain reusable
until active work is cancelled or the worker fails. Late messages and errors from
retired workers are ignored. Stale results never replace the current preview or download.
Worker startup, transport, and runtime failures reject outstanding requests; the
next request creates a fresh worker. Generation errors leave the worker reusable.

`lib/pdf/pdf-preview-engine` owns one shared EmbedPDF local engine while preview
PDFs are open or generation holds a warm-up lease. For nonempty Markdown,
the loading hook starts renderer warm-up before awaiting PDF generation, so both
workers initialize in parallel. The warm-up lease transfers to the opened PDF;
cancellation, generation failure, and unmount release it even if generation has
not settled. Empty workspaces do not warm the renderer. Its dedicated worker loads the explicitly bundled PDFium WASM
binary, parses the generated PDF bytes and rasterizes only nearby pages. The main
thread copies the returned RGBA pixels into double-buffered canvases. No cloud
engine, remote font fallback, or image-encoder service is used. Cancelling a render
aborts its worker job and prevents late pixels from painting. Replacing a document
keeps the previous one until the new PDF is available; closing the last document
releases the engine and worker. IndexedDB autosave and preference storage stay
independent of document generation. Worker count does not grow with edits.

Vite emits ES module workers to preserve dynamic imports for pdfmake and footnote
layout. Its resolver prefers the `worker` export condition before the usual client
conditions, including in development: the Markdown entity decoder's browser export
requires a DOM, while its worker export does not. No worker fetches document images
or sends document contents anywhere; font assets are served with the application.

Desktop settings forms and the mobile settings drawer load when Settings is
opened. Their triggers remain available while loading; keyboard entry and focus
restoration also cover the loading state. When the inspector finishes loading,
focus transfers into its controls only if it still belongs to the loading panel;
editing elsewhere keeps focus. Failed loads are announced without
trapping focus. The loading placeholder consumes its autofocus request when its
Close button receives focus. The loaded inspector independently acknowledges the
eventual handoff once. Returning from mobile layout preserves editor focus both
before and after the settings chunk finishes loading.
React, React DOM, and Scheduler share a separate framework chunk
that browsers can cache independently of application edits. This is distinct from
deferring settings: the framework remains part of the initial download.

The production-build regression test limits each entry chunk to 500,000 bytes
and the complete initial static JavaScript import graph to 600,000 bytes. The
latter includes shared framework/runtime chunks, so moving code between initial
chunks cannot hide growth in startup downloads. Deferred editor and PDF chunks
retain their existing engines and quality settings.

The deferred editor has separate CodeMirror state/view and editor-extension
chunks, each limited to 500,000 bytes by the build test. They are requested only
when the editor loads; no editor extensions are removed. This improves individual
chunk sizes and caching rather than reducing the editor's aggregate download.
pdfmake remains its supported, prebundled browser distribution: ordinary module
chunking cannot divide that single dependency module. Keep the size warning
visible rather than maintaining a custom PDF engine build solely to silence it.

### Bitcoin support

The optional public `VITE_BITCOIN_ADDRESS` is selected into `appConfig.env.bitcoinAddress`.
Vite generates its Bitcoin payment QR as a PNG data URL using the development-only `qrcode`
package and exposes it at `appConfig.support.bitcoinQrCode`. The shared support dialog
uses this embedded image, a wallet URI, and the Clipboard API without network calls.
Leaving the address blank hides both support entry points.
