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
