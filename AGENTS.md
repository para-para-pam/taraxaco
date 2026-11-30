# Project Instructions

Taraxaco is a free, browser-based Markdown editor and PDF converter (static SPA). Write or import Markdown (file picker or drag and drop), preview professionally formatted documents, customize appearance, and export PDFs — all locally in the browser.

**Primary objective:** reliable, privacy-focused Markdown-to-PDF with excellent output and maintainable engineering. Quality over feature quantity.

## Core principles

- Privacy first: all document processing happens locally in the browser.
- No backend, databases, server-side APIs, or authentication.
- Prefer simple, maintainable solutions.
- PDF rendering and document typography are first-class features.
- Support reasonably large Markdown without blocking the UI.
- Preserve accessibility; keep business logic separate from presentation.

## Technology stack

Source of truth: existing project configuration (`package.json`, `components.json`).

Vite · React · TypeScript (strict) · pnpm · Tailwind CSS · shadcn/ui with Base UI · `@base-ui/react` · Vitest · React Testing Library · Playwright

**Constraints:** pnpm only · no Next.js APIs · do not replace the UI stack · inspect config before using a library · evaluate Markdown/PDF/syntax-highlighting libs before adding them.

## Hard rules (every task)

- Never send user documents to external services; never introduce backend, auth, tracking, or cloud storage without explicit approval.
- Local Markdown import is required (file picker and drag-and-drop); reading a file in the browser is not a remote upload.
- Sanitize Markdown HTML; treat typed and imported Markdown as untrusted input.
- No server-side PDF generation.
- Do not expand into a general document-management platform.
- Free/MIT; donations optional only — never gate features or add payment processing in-app.
- Do not invent package scripts, APIs, or dependencies; do not disable type/lint/test checks to pass.
- Never claim verification passed without running it.

## Directory layout

- `src/app/` — application composition, workspace layout, and app-wide controls
- `src/components/ui/` — shared shadcn/ui
- `src/components/custom/` — custom Base UI primitives
- `src/features/` — editor, preview, and support components, hooks, and utilities
- `src/hooks/`, `src/stores/`, `src/types/` — shared hooks, document state, and dependency-free types
- `src/lib/document/`, `src/lib/markdown/`, `src/lib/pdf/` — shared document infrastructure and rendering engines
- `src/testing/` — shared test setup, fixtures, harnesses, and architecture checks

Dependencies flow from app to features to shared modules. Features must not import one
another; shared modules must not import features or app. Markdown/PDF engines remain
independent of React and stores. Use direct imports, preserve lazy-loading boundaries,
and colocate tests; cross-feature workflow tests belong in `src/app/`.

## Specialized docs (read when relevant)

| Topic                                               | Doc                                                    |
| --------------------------------------------------- | ------------------------------------------------------ |
| Architecture, state, TypeScript, React, performance | [docs/architecture.md](./docs/architecture.md)         |
| UI, Base UI, accessibility, visual design           | [docs/ui.md](./docs/ui.md)                             |
| Markdown processing                                 | [docs/markdown.md](./docs/markdown.md)                 |
| Document rendering and PDF export                   | [docs/pdf-export.md](./docs/pdf-export.md)             |
| Privacy and security details                        | [docs/privacy-security.md](./docs/privacy-security.md) |
| Testing priorities and E2E workflow                 | [docs/testing.md](./docs/testing.md)                   |
| Implementation workflow and agent collaboration     | [docs/workflow.md](./docs/workflow.md)                 |

## AI skills

Skills live under `.agents/skills/`. Use the most relevant skill for the task; do not invoke every skill every time. Skills support project constraints — they do not override them.

| Skill                            | Use for                           |
| -------------------------------- | --------------------------------- |
| `shadcn`                         | Component install/customization   |
| `web-ui-base-ui`                 | Custom Base UI primitives         |
| `frontend-design`                | Visual design / UI implementation |
| `vercel-react-best-practices`    | React performance                 |
| `vercel-composition-patterns`    | Component composition             |
| `web-design-guidelines`          | UI / a11y review                  |
| `systematic-debugging`           | Root-cause debugging              |
| `test-driven-development`        | Behavior-driven changes           |
| `verification-before-completion` | Final validation                  |

## Conflict resolution

1. Explicit user instructions for the current task
2. Project docs under `docs/`
3. This file
4. Existing code conventions
5. General best practices

Ask before irreversible architectural choices.
