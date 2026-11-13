# Architecture

Feature-based organization. Extend the existing repository structure consistently.

## Directory conventions

- `src/components/ui/` — shared shadcn/ui components
- `src/components/custom/` — custom components and primitives built with Base UI
- `src/features/` — feature-specific components, hooks, state, and logic

## Architectural rules

- Reuse existing components before creating new ones.
- Prefer composition over unnecessary abstractions.
- Keep React components focused on presentation and user interaction.
- Keep Markdown processing independent of React.
- Keep local file import (read/validate Markdown files) independent of React UI where practical.
- Keep document rendering independent of the editor implementation.
- Keep PDF export logic independent of UI components.
- Separate domain logic from presentation logic.
- Avoid unnecessary global state management.
- Use browser APIs where they provide reliable native functionality.
- Avoid premature generalization and over-engineering.
- Remain modular without introducing unnecessary layers.

## State and persistence

- Keep editor state local to the application.
- Use localStorage for lightweight preferences and small autosave data.
- Consider IndexedDB for larger documents or multiple saved projects.
- Never persist document content unnecessarily.
- Handle unavailable storage and storage quota errors gracefully.
- Do not assume browser storage is permanent.
- Do not store sensitive information in URLs.
- Users must always be able to export their Markdown source independently of local persistence.

## TypeScript and code quality

- Use strict TypeScript.
- Prefer explicit interfaces and types for domain models.
- Avoid implicit `any`; use `unknown` where appropriate.
- Avoid unnecessary type assertions and non-null assertions where safer alternatives exist.
- Prefer immutable data transformations.
- Use descriptive names; keep functions focused.
- Avoid deeply nested conditional logic and premature abstractions.
- Remove unused code and dependencies.
- Do not disable TypeScript, linting, or test checks simply to make an implementation pass.

## React guidelines

- Use functional components and hooks.
- Keep components focused and reasonably small.
- Extract reusable logic into custom hooks when appropriate.
- Avoid unnecessary effects; do not use effects for calculations that can be derived during rendering.
- Avoid unnecessary state duplication.
- Use stable keys when rendering collections.
- Avoid unnecessary re-renders; use memoization only when there is a clear performance benefit.
- Keep expensive processing outside the main rendering thread when appropriate.

Follow the `vercel-react-best-practices` and `vercel-composition-patterns` skills when relevant.

## Performance

- Keep the initial JavaScript bundle reasonably small.
- Lazy-load optional heavy functionality.
- Avoid loading unnecessary syntax-highlighting languages.
- Avoid blocking the main thread with expensive operations.
- Consider Web Workers for expensive processing.
- Avoid unnecessary parsing and rendering.
- Handle large documents without freezing the editor.
- Measure before introducing complex optimizations.
