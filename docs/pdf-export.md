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
- Support page numbering and headers/footers.
- Ensure fonts are loaded before export.
- Avoid unnecessary blank pages.

## Implementation guidelines

- Build one pdfmake document and use that same PDF blob for the on-screen preview and the download.
- Render the preview from the blob in the browser so the pages on screen are the file the user saves.
- Do not introduce server-side PDF generation.
- Keep PDF generation in the browser. The downloaded file is the blob already shown in the preview.
- Test the generated PDF, since that file is also the preview.
- Validate output in supported browsers.

Additional libraries for pagination and PDF export must be evaluated before introduction.
