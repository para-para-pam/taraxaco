# Agent Instructions

## Product constraints

- Taraxaco is a free/MIT static Markdown-to-PDF SPA; prioritize reliable PDF output, privacy, and maintainable engineering over new features.
- Keep document processing and PDF generation in the browser; never send document contents to external services.
- Do not introduce backend services, databases, tracking, or cloud storage without explicit user approval.
- Do not introduce authentication.
- Preserve local Markdown import through both the file picker and drag-and-drop.
- Treat typed and imported Markdown as untrusted; omit raw HTML and validate links as specified in [privacy-security.md](docs/privacy-security.md).
- Keep donations optional; never gate features or add in-app payment processing.
- Do not expand the app into general document management.

## Repository conventions

- Use pnpm only; inspect `package.json`, `pnpm-lock.yaml`, and `components.json` before choosing commands or libraries.
- Preserve the Vite/React/TypeScript and Tailwind/shadcn/Base UI stack; do not use Next.js APIs or substitute Radix primitives.
- Evaluate Markdown, PDF, and syntax-highlighting libraries before adding dependencies.
- Do not add third-party integrations without approval.
- Follow [architecture.md](docs/architecture.md) for directory ownership, import boundaries, and lazy loading.
- Keep Markdown/PDF engines independent of React and stores; preview and export must use the same PDF blob.
- Preserve accessibility and keep expensive document processing off the UI thread.
- Do not overwrite unrelated user changes or disable type, lint, or test checks to pass.

## Commands

| Task                        | Command                                  |
| --------------------------- | ---------------------------------------- |
| Install locked dependencies | `pnpm install --frozen-lockfile`         |
| Development server          | `pnpm dev`                               |
| Focused tests               | `pnpm exec vitest run <path/to/test.ts>` |
| Format changed docs         | `pnpm exec oxfmt <path/to/file.md>`      |
| Check formatting            | `pnpm fmt:check`                         |
| Full verification           | `pnpm check`                             |

- Configure public build values from `.env.example` before serving or building; see [README.md](README.md#getting-started).
- Choose checks using [testing.md](docs/testing.md); report only verification actually run.

## Task-specific references

| Topic                                     | Read before changing                                 |
| ----------------------------------------- | ---------------------------------------------------- |
| Architecture, state, React, performance   | [docs/architecture.md](docs/architecture.md)         |
| UI, Base UI, accessibility                | [docs/ui.md](docs/ui.md)                             |
| Markdown syntax, import, rendering        | [docs/markdown.md](docs/markdown.md)                 |
| PDF generation, pagination, fonts         | [docs/pdf-export.md](docs/pdf-export.md)             |
| Privacy, raw HTML, URL handling           | [docs/privacy-security.md](docs/privacy-security.md) |
| Tests and browser verification            | [docs/testing.md](docs/testing.md)                   |
| Implementation and documentation workflow | [docs/workflow.md](docs/workflow.md)                 |
| Build environment and deployment          | [docs/deployment.md](docs/deployment.md)             |

## Conflicts

- Apply explicit task instructions, then topic-specific project docs, then this file, then existing conventions, then general best practices, within higher-priority system and developer instructions.
- Ask before irreversible architectural choices; report conflicts between documentation and code instead of silently treating either as the intended behavior.
