# Markdown Processing

Markdown processing must remain independent of the React UI.

## Source editor

The Markdown source pane uses CodeMirror 6 via `@uiw/react-codemirror` and `@codemirror/lang-markdown`. The editor is a controlled view over the document store’s Markdown string (`value` / `onChange` → `setMarkdown`). Preview and PDF pipelines must not depend on CodeMirror APIs.

## Functional requirements

- Support standard Markdown and GitHub Flavored Markdown (GFM).
- Support headings, lists, tables, links, images, blockquotes, and code blocks.
- Render embedded base64 PNG and JPEG images locally in the shared preview/export PDF, including reference images and images in footnotes. Preserve aspect ratio and fit within the page. Invalid or unsupported images and remote image URLs use the local placeholder; never fetch document images.
- Preserve document structure.
- Resolve reference definitions throughout the parsed tree; the first definition for an identifier wins.
- Share reference resolution and unique heading destinations between the PDF and accessible previews.
- Keep normal paragraph spacing for the first blank line between blocks. Each additional blank line adds one paragraph-height line of space in the PDF preview and export, including within lists and blockquotes. Ignore leading/trailing blank lines and preserve code-block whitespace as written.
- Handle malformed or incomplete Markdown gracefully.
- Number footnotes across the entire document by first reference; never restart numbering on a new page. Resolve forward definitions and reuse the number for references to the same identifier. Render definitions as page-bottom notes in the PDF, with clickable numbered references. Repeat a note on each page that references it; continue oversized notes across pages without dropping content.
- Expose footnotes as a semantic list with clickable numbered references in the accessible preview. Omit unreferenced definitions from the rendered document.
- Preserve GFM table column alignment and normalize each row to the header's column count in both renderers.
- Preserve the paragraph gap in loose lists. Task markers use the bundled Taraxaco Symbols font so checked and unchecked boxes survive PDF encoding.

## File import

Users must be able to open local Markdown into the editor without leaving the browser.

- Support importing `.md`, `.markdown`, and `.txt` files via a file picker.
- Support drag-and-drop import onto the editor / drop target.
- Read files with browser File APIs only — never send file contents to a server.
- Replace or load the imported source into editor state after a successful read.
- Reject unsupported file types with a clear, accessible error.
- Handle read failures and empty files gracefully.
- Treat imported content as untrusted input (the same raw-HTML omission and URL validation as typed Markdown).

Keep file-reading / import logic independent of React UI where practical so it stays unit-testable.

All import controls share one active file read and at most one pending import.
New requests replace the pending file without reading it; the latest pending file
starts after the active read settles. Superseded reads cannot replace the document
or report stale errors. Editing or starting a new document also invalidates pending
imports, which are skipped before reading. An active browser `File.text()` read
finishes normally; its stale result is discarded.

## Implementation guidelines

- Prefer established Markdown processing libraries.
- Keep parsing and transformation logic testable independently.
- Avoid implementing a custom Markdown parser.
- Build the document from the parsed Markdown tree. The preview is that PDF, not rendered HTML.
- Keep editor state and rendered document state synchronized.
- Avoid unnecessary reparsing and rendering.

## Security

Markdown content is untrusted input. See [privacy-security.md](./privacy-security.md) for raw-HTML omission and URL handling rules.
