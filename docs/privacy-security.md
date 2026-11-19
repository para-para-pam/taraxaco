# Privacy and Security

Privacy is a fundamental product requirement. Security must not be sacrificed for Markdown rendering compatibility.

## Data handling

- Never send user documents or Markdown content to external services.
- Local file import (file picker or drag and drop) is allowed: files are read in the browser only.
- Never introduce a backend or cloud storage without explicit user approval.
- Never introduce authentication.
- Do not collect document contents in analytics or error-reporting systems.
- Do not transmit personal document information through third-party APIs.
- Do not introduce tracking scripts without explicit approval.

## Markdown security

Markdown content is untrusted input — including text typed in the editor and content loaded from local files.

- Do not render Markdown as HTML. The preview and the download are the same locally generated PDF.
- Prevent arbitrary script execution.
- Validate URLs and handle potentially dangerous URL schemes.
- Treat imported Markdown files as untrusted input.
- Do not introduce unnecessary HTML injection capabilities.
