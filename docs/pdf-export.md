# Document Rendering and PDF Export

PDF export is a first-class product feature. The exported PDF should closely match the document preview. PDF quality takes precedence over implementing additional editor features.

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

- Prefer browser-native printing when it provides sufficient output quality.
- Evaluate Paged.js or other client-side pagination solutions when advanced pagination is necessary.
- Do not introduce server-side PDF generation.
- Keep print-specific CSS separate from application UI styles.
- Test actual PDF output, not only the browser preview.
- Validate output in supported browsers.

Additional libraries for pagination and PDF export must be evaluated before introduction.
