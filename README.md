# Taraxaco

**Markdown to beautifully crafted PDF documents.**

[Open Taraxaco](https://taraxaco.pages.dev/) — free to use in your browser, no installation required.

Taraxaco is a free, browser-based Markdown editor and PDF converter. Write Markdown, import a `.md` file (file picker or drag and drop), preview your document in real time, customize its appearance, and export professional-looking PDFs — without creating an account or sending your documents to a server.

Built with React and TypeScript, Taraxaco focuses on simplicity, privacy, and high-quality document rendering.

## Features

### Writing and editing

- Markdown editor with syntax highlighting.
- Real-time document preview.
- GitHub Flavored Markdown (GFM) support.
- Headings, lists, tables, links, embedded PNG/JPEG images, blockquotes, and code blocks.
- Import Markdown and text files (`.md`, `.markdown`, `.txt`) via file picker or drag and drop.
- Remote images use a local placeholder; document images are never fetched.

### Document customization

- Typography and layout customization.
- A4 and Letter page sizes.
- Configurable page margins.
- Portrait and landscape orientation.
- Optional page breaks before H2 sections.

### PDF export

- Client-side PDF export.
- Consistent document formatting.
- Print-friendly layouts.
- Page-bottom footnotes with document-wide numbering.

Page numbering, headers/footers, and syntax highlighting in exported code blocks
are not implemented. Editor syntax highlighting is separate.

### Privacy

- No user accounts.
- No remote document uploads — files stay on the device.
- No application backend.
- Document processing happens locally in the browser.
- No cloud storage or synchronization.

## Technology Stack

| Area              | Technology                    |
| ----------------- | ----------------------------- |
| Framework         | React                         |
| Language          | TypeScript (strict mode)      |
| Build tool        | Vite                          |
| Package manager   | pnpm                          |
| Styling           | Tailwind CSS                  |
| UI components     | shadcn/ui with Base UI        |
| Custom primitives | @base-ui/react                |
| Testing           | Vitest, React Testing Library |

## Getting Started

### Requirements

- Node.js matching [`.nvmrc`](.nvmrc)
- pnpm

### Installation

```bash
git clone https://github.com/para-para-pam/taraxaco.git
cd taraxaco
pnpm install
```

### Development

Copy `.env.example` to `.env` and set the required public values:

```bash
cp .env.example .env
```

- `VITE_CONTACT_EMAIL`: a valid contact email address.
- `VITE_GITHUB_URL`: an absolute HTTP(S) repository URL.
- `VITE_APP_DISPLAY_NAME`: a nonempty display name (for example, `Taraxaco`), used in the UI, page title, search/social descriptions, social titles and site name, and structured data.
- `VITE_COPYRIGHT_OWNER`: a nonempty copyright owner.
- `VITE_SITE_URL`: public website origin for canonical and social-sharing URLs (defaults to `https://taraxaco.pages.dev/`). Use HTTP(S) without credentials, a subpath, query, or fragment.
- `VITE_BITCOIN_ADDRESS`: optional public BTC receiving address; blank or omitted hides Bitcoin support.
- `VITE_PREVIEW_UPDATE_INTERVAL_MS`: an integer from 50 to 1000 milliseconds (example: `400`).

Bitcoin support is available from the desktop footer and mobile About & support dialog.
Its QR code is generated locally at build time; no wallet API or external QR service is used.
Set the address in your deployment build environment too; the local `.env` is ignored by Git.

Vite validates the required values with Zod before starting development or bundling a build.
Missing, blank, or invalid values stop the command with a list of fields to fix.
Mode-specific files such as `.env.production` follow Vite's normal precedence;
values supplied by the shell take priority. Restart Vite after changing environment values.
All values are public and included in the application bundle. Never put secrets in them.
Tests use the committed `.env.test` fixtures and do not require a personal `.env` file.

```bash
pnpm dev
```

### Production build

```bash
pnpm build
```

### Run tests

```bash
pnpm test
```

### Deployment

The production app is live at [taraxaco.pages.dev](https://taraxaco.pages.dev/).

Connect Cloudflare Pages directly to GitHub for automatic deployments. Follow the
[deployment guide](docs/deployment.md) for the build command, required public
environment variables, previews, and custom domains.

### Verification

```bash
pnpm check
```

Runs type checking, linting, Fallow, React Doctor, tests, and the production build.
Use `pnpm check:fallow` for Fallow alone; see [Testing](docs/testing.md) for its
failure limits and advisory findings.
Use `pnpm check:react` for React Doctor alone; warnings and errors fail the check.
It runs non-interactively so a clean scan exits without waiting for input.

## Project Principles

1. **Privacy first:** Documents must never leave the user's device.
2. **No unnecessary infrastructure:** The application remains a static SPA.
3. **Simple user experience:** Writing and exporting should require minimal effort.
4. **High-quality output:** PDF rendering is a core product feature.
5. **Accessibility:** Follow WCAG accessibility principles.
6. **Maintainability:** Keep business logic independent of UI components where practical.
7. **Minimal dependencies:** Prefer existing libraries and browser APIs over unnecessary dependencies.

## Project Structure

The application follows feature-based organization adapted from
[Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md).

```text
src/
├── app/              # App shell, workspace, mobile controls, integration tests
├── assets/           # Bundled fonts and images
├── components/       # Shared UI, branding, and icons
│   └── ui/           # shadcn/ui components
├── config/           # Application configuration and build-safe constants
├── features/         # Editor, preview, support: components/hooks/utils
├── hooks/            # Shared React hooks
├── lib/              # Document infrastructure, Markdown, PDF, cn helper
├── stores/           # Shared document state
├── testing/          # Test setup, fixtures, PDF harness, architecture checks
├── types/            # Dependency-free shared document types
├── main.tsx          # React bootstrap
└── index.css         # Global styles
```

The app composes features; features consume shared modules without importing each other.
Markdown/PDF engines stay independent of React and stores. Tests live beside their modules,
with cross-feature tests in `app/`. Import boundaries are checked by Vitest as part of
`pnpm check`. See [Architecture](docs/architecture.md) for ownership and dependency rules.

## Roadmap

### MVP

- ✅ Markdown editor.
- ✅ Real-time Markdown preview.
- ✅ GitHub Flavored Markdown support.
- ✅ Markdown file import (file picker and drag and drop).
- ✅ A4 and Letter page formats.
- ✅ Configurable page margins.
- ✅ PDF export.
- ✅ Local document autosave.
- ✅ Responsive application layout.
- ✅ Automated tests.
- ✅ [Public deployment](https://taraxaco.pages.dev/).
- [ ] Syntax-highlighted PDF code blocks.
- [ ] Page numbering and headers/footers.

### Future possibilities

- [ ] Mermaid diagrams.
- [ ] Mathematical formulas using LaTeX.
- [ ] Advanced table of contents.
- [ ] Custom CSS.
- [ ] Document themes.
- [ ] Batch Markdown-to-PDF conversion.
- [ ] Document templates.

## Support the Project

Taraxaco is free and open source.

If you find it useful, consider supporting its development through a voluntary donation.

Donations are completely optional and do not unlock features or change application functionality.

Bitcoin support appears when the optional public address is configured; see
[Development](#development).

## Contributing

Contributions, bug reports, and suggestions are welcome.

Before submitting changes:

- Follow [AGENTS.md](./AGENTS.md) and the specialized guides under [`docs/`](./docs/).
- Use pnpm exclusively.
- Keep changes focused and well documented.
- Add or update tests when appropriate.
- Ensure the production build succeeds.
- Ensure existing tests pass.

## License

Taraxaco is released under the [MIT License](./LICENSE).

Copyright (c) 2026 Taraxaco contributors.
