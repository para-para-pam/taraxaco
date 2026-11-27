# Markdown Processing

Markdown processing must remain independent of the React UI.

## Source editor

The Markdown source pane uses CodeMirror 6 via `@uiw/react-codemirror` and `@codemirror/lang-markdown`. The editor is a controlled view over the document store’s Markdown string (`value` / `onChange` → `setMarkdown`). Preview and PDF pipelines must not depend on CodeMirror APIs.

## Functional requirements

- Support standard Markdown and GitHub Flavored Markdown (GFM).
- Support headings, lists, tables, links, images, blockquotes, and code blocks.
- Preserve document structure.
- Resolve reference definitions throughout the parsed tree; the first definition for an identifier wins.
- Share reference resolution and unique heading destinations between the PDF and accessible previews.
- Keep normal paragraph spacing for the first blank line between blocks. Each additional blank line adds one paragraph-height line of space in the PDF preview and export, including within lists and blockquotes. Ignore leading/trailing blank lines and preserve code-block whitespace as written.
- Handle malformed or incomplete Markdown gracefully.

## File import

Users must be able to open local Markdown into the editor without leaving the browser.

- Support importing `.md` (and related text Markdown) files via a file picker.
- Support drag-and-drop import onto the editor / drop target.
- Read files with browser File APIs only — never send file contents to a server.
- Replace or load the imported source into editor state after a successful read.
- Reject unsupported file types with a clear, accessible error.
- Handle read failures and empty files gracefully.
- Treat imported content as untrusted input (same sanitization path as typed Markdown).

Keep file-reading / import logic independent of React UI where practical so it stays unit-testable.

## Implementation guidelines

- Prefer established Markdown processing libraries.
- Keep parsing and transformation logic testable independently.
- Avoid implementing a custom Markdown parser.
- Build the document from the parsed Markdown tree. The preview is that PDF, not rendered HTML.
- Keep editor state and rendered document state synchronized.
- Avoid unnecessary reparsing and rendering.

## Security

Markdown content is untrusted input. See [privacy-security.md](./privacy-security.md) for sanitization and URL handling rules.
