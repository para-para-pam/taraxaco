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

### Application configuration

Import `appConfig` from `@/config/app-config` for application metadata, public environment
values, document defaults, preview/workspace settings, storage keys, and startup values.
The object and its nested configuration groups are frozen and typed as readonly. Copy
defaults before using them as mutable state or passing them to APIs that require mutable arrays.

Static settings live in the dependency-free `app-constants` module, which build tooling
can also import. Configuration does not depend on React, stores, or feature modules.
Document types live in `lib/document-types`; rendering metrics, assets, conversion factors,
labels, and implementation constants stay with their owning modules.

Vite loads and validates the required display name, copyright owner, contact email, repository
URL, and preview update interval using Zod before serving or bundling. The interval is converted
to a positive integer in milliseconds within the browser timer range. It injects an explicitly selected public build object containing those
values and the package version. Display metadata and the update interval remain available at
`appConfig.app.name`, `appConfig.app.copyrightOwner`, and `appConfig.preview.updateIntervalMs`. Automatic environment exposure is disabled; application
code consumes `appConfig.env`, rather than reading environment variables directly. Zod
and Node build helpers are development-only and are not imported by application code.

`appConfig.runtime.currentYear` is calculated when its browser module first runs. It stays
stable across React renders and remounts until the page reloads (or development HMR reloads
the module). The build never calculates this year. The pre-paint inline theme script receives
the same configured storage key through Vite's HTML transform, preserving theme startup.

- Keep editor state local to the application.
- Use localStorage for lightweight preferences and small autosave data.
- Consider IndexedDB for larger documents or multiple saved projects.
- Never persist document content unnecessarily.
- Handle unavailable storage and storage quota errors gracefully.
- Keep queued autosaves independent of previous write failures. Preserve legacy recovery data until document and preference migration both succeed.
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

### Bitcoin support

The optional public `VITE_BITCOIN_ADDRESS` is selected into `appConfig.env.bitcoinAddress`.
Vite generates its Bitcoin payment QR as a PNG data URL using the development-only `qrcode`
package and exposes it at `appConfig.support.bitcoinQrCode`. The shared support dialog
uses this embedded image, a wallet URI, and the Clipboard API without network calls.
Leaving the address blank hides both support entry points.
