# Document Rendering and PDF Export

PDF export is a first-class product feature. The on-screen preview and the downloaded file are the same PDF. PDF quality takes precedence over implementing additional editor features.

## Rendering requirements

- Support A4 and Letter paper sizes.
- Support configurable page margins.
- Avoid splitting headings from following content where possible.
- Avoid splitting code blocks across pages where possible.
- Handle long tables and wide content.
- Handle images that exceed page dimensions.
- Preserve clickable links.
- Ensure fonts are loaded before export.
- Avoid unnecessary blank pages.

## Implementation guidelines

- Build one pdfmake document and use that same PDF blob for the on-screen preview and the download.
- Render that blob locally with `@embedpdf/engine` (PDFium WASM); preserve the browser-only processing constraints in [privacy-security.md](privacy-security.md).
- Test the generated PDF, since that file is also the preview.
- Validate output in supported browsers.

Markdown parsing and the complete pdfmake pipeline run in one lazily created
application worker. It returns the same PDF Blob used by the preview and download,
plus the parsed tree and metadata for the accessible preview. PDF definitions and
their callbacks stay inside the worker. EmbedPDF uses a separate local worker
for parsing and rasterizing that blob; persistence does not share either processing
queue. Vite emits both the worker script and the matching WASM binary. Their
explicit asset URLs prevent worker-relative WASM lookups from reaching an HTML
fallback. The app supplies bytes directly to the local engine and uses raw RGBA
rasters, with no cloud engine, CDN, or remote font requests.

Cancelling an active generation terminates the application worker so obsolete
synchronous parsing, layout, and PDF writing cannot block the latest edit. A fresh
worker handles the next request. Successful generations reuse their worker and
caches; cancelling active work discards its font and parsed-document caches.
The existing preview stays visible while its replacement is generated.

Before converting the Markdown tree, `pdf-assets.ts` prepares the task-marker font
and validates each unique embedded image once. Image decoding is capped at four
concurrent operations across the document, including referenced footnotes; unused
footnote definitions are skipped. Block, list, table, and inline conversion then
run synchronously in source order inside the application worker. Remote images
continue to use the local placeholder without network requests.

Additional libraries for pagination and PDF export must be evaluated before introduction.

## Current limitations

Page numbering, headers/footers, generated tables of contents, and syntax-highlighted
PDF code blocks are not implemented. They are not requirements to add during unrelated work.

## H2 section pagination

The Page tab in document settings includes **Start each H2 section on a new page**, off by default. It is saved locally with the other page preferences and cleared by Page's **Reset to defaults** action. Older saved preferences keep automatic pagination.

When enabled, parsed level-two headings (including setext H2 headings) begin a new page. Subheadings and section content flow normally, and long sections can span multiple pages. A heading already beginning a page does not create an extra blank page. Literal `##` inside code is unaffected. Content before the first H2 stays on the preceding page when present.

Changing the setting regenerates the shared preview/export PDF and disables export until the updated preview is ready. Footnote placement uses the same section breaks while keeping document-wide numbering.

Section breaks are marked on the generated content before layout by
`pdf-h2-pagination.ts`. Do not implement this setting with pdfmake's dynamic
`pageBreakBefore` callback: each newly moved section triggers another layout of
the entire document. Marking breaks in one traversal avoids that repeated work.
The first content heading is exempt so an opening H2 does not create a blank page.

## Footnote layout

Documents with footnotes use an additional local layout pass. `pdf-footnotes.ts` coordinates measurement and page composition, while `pdf-measured-layout.ts` isolates the adapter to pdfmake 0.3's measured output stream (`_pdfMakePages`). It checks the available element types and re-emits measured text, vectors, and embedded images as positioned PDF content. Image sources may be dictionary keys or inline data URLs, as retained by pdfmake 0.3.16; the adapter resolves both and accepts only embedded image data. This preserves the selected fonts, wrapping, table borders, code whitespace, and links while allowing notes and body content to share a page without overlap. Keep the generated-PDF regression tests when upgrading pdfmake; the measured stream is an internal library interface.

The body reserves a consistent note area across the document, sized from the notes and capped near half the usable page height. This conservative reservation can leave extra whitespace on pages with few or no notes. Oversized notes share the available area and continue on subsequent pages; new notes begin on their reference page alongside existing continuations. Notes use 85% of the body font size without extra navigation labels. Documents without footnotes retain the normal single-layout path.

Footnote measurement and final PDF generation share one cached loader for bundled font assets served by the app. Only the document’s required text families are loaded: the selected body family, plus monospace when code appears in the body or notes. Each required family loads all four styles. In-flight and successful font-file loads and family registrations are reused across previews, font changes, and layout passes within the same processing worker. Each family’s font data is decoded into pdfmake’s virtual filesystem only once after a successful registration in that worker. A failed download or registration can be retried; successful files and other registered families remain cached until the worker is terminated. Checkbox glyphs are original MIT-licensed outlines in `TaraxacoSymbols-Regular.ttf`; regenerate them with `python3 scripts/generate-symbol-font.py`. No platform font is required.
