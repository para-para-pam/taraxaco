# Taraxaco

**Markdown to beautifully crafted PDF documents.**

Taraxaco is a free, browser-based Markdown editor and PDF converter. Write Markdown, import a `.md` file (file picker or drag and drop), preview your document in real time, customize its appearance, and export professional-looking PDFs — without creating an account or sending your documents to a server.

Built with React and TypeScript, Taraxaco focuses on simplicity, privacy, and high-quality document rendering.

## Features

### Writing and editing

- Markdown editor with syntax highlighting.
- Real-time document preview.
- GitHub Flavored Markdown (GFM) support.
- Headings, lists, tables, links, ~~images~~, blockquotes, and code blocks.
- Import Markdown files (`.md`) via file picker or drag and drop.

### Document customization

- Typography and layout customization.
- A4 and Letter page sizes.
- Configurable page margins.
- ~~Document title and metadata.~~
- ~~Professional document themes.~~
- ~~Automatically generated table of contents.~~

### PDF export

- Client-side PDF export.
- Consistent document formatting.
- Print-friendly layouts.
- ~~Page numbering and headers/footers.~~
- ~~Syntax-highlighted code blocks.~~

### Privacy

- No user accounts.
- No remote document uploads — files stay on the device.
- No application backend.
- Document processing happens locally in the browser.
- No cloud storage or synchronization.

## Technology Stack

| Area              | Technology                                |
| ----------------- | ----------------------------------------- |
| Framework         | React                                     |
| Language          | TypeScript (strict mode)                  |
| Build tool        | Vite                                      |
| Package manager   | pnpm                                      |
| Styling           | Tailwind CSS                              |
| UI components     | shadcn/ui with Base UI                    |
| Custom primitives | @base-ui/react                            |
| Testing           | Vitest, React Testing Library, Playwright |

## Getting Started

### Requirements

- Node.js (LTS)
- pnpm

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/taraxaco.git
cd taraxaco
pnpm install
```

### Development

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

### Verification

```bash
pnpm check
```

## Project Principles

1. **Privacy first:** Documents must never leave the user's device.
2. **No unnecessary infrastructure:** The application remains a static SPA.
3. **Simple user experience:** Writing and exporting should require minimal effort.
4. **High-quality output:** PDF rendering is a core product feature.
5. **Accessibility:** Follow WCAG accessibility principles.
6. **Maintainability:** Keep business logic independent of UI components where practical.
7. **Minimal dependencies:** Prefer existing libraries and browser APIs over unnecessary dependencies.

## Project Structure

The application follows feature-based organization.

```text
src/
├── components/
│   └── ui/           # Shared shadcn/ui components
├── components/
│   └── custom/       # Custom Base UI components
├── features/         # Feature-specific functionality
└── ...
```

The actual structure may evolve as the application develops.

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
- [ ] Public deployment.
- ~~[ ] Syntax-highlighted code blocks.~~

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

<!-- Add a donation link when a provider has been selected. -->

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
