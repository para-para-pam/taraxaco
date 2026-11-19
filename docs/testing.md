# Testing

Use the existing testing stack:

- Vitest for unit tests
- React Testing Library for component tests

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
