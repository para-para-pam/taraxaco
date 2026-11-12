# Project Instructions

## Stack

- Vite, React, TypeScript (strict)
- pnpm only
- Tailwind CSS
- shadcn/ui with Base UI
- Vitest, React Testing Library, Playwright

## Architecture

- Use feature-based organization.
- Shared shadcn components: src/components/ui/
- Custom Base UI components: src/components/custom/
- Feature-specific components: src/features/
- Reuse existing components before creating new ones.
- Prefer composition over unnecessary abstractions.

## UI

- Use shadcn/ui components by default.
- Use @base-ui/react for custom primitives.
- Never substitute Radix primitives.
- Do not assume Radix APIs such as asChild.
- Use Base UI render composition APIs.
- Follow components.json configuration.
- Use Tailwind and established design tokens.
- Preserve keyboard, focus and accessibility behavior.
- Support responsive layouts and existing theme modes.

## AI Skills

- shadcn: component installation and customization
- web-ui-base-ui: custom Base UI primitives
- frontend-design: visual design
- vercel-react-best-practices: React implementation
- vercel-composition-patterns: architecture
- web-design-guidelines: UI reviews
- systematic-debugging: troubleshooting
- test-driven-development: behavioral changes
- verification-before-completion: final validation

## Workflow

1. Inspect relevant code and configuration.
2. Prefer existing components.
3. Implement minimal focused changes.
4. Add or update appropriate tests.
5. Run pnpm check when available.
6. Report verification results.

## Rules

- Do not introduce Next.js APIs.
- Avoid `any`.
- Do not add unnecessary dependencies.
- Do not overwrite shadcn components without review.
- Use pnpm exclusively.
- Do not claim tests passed without running them.
