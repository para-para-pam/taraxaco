# Development Workflow

## Before making changes

1. Inspect the relevant source files and configuration.
2. Read existing documentation.
3. Understand existing implementation conventions.
4. Identify affected modules and dependencies.
5. Check whether reusable components already exist.
6. Identify relevant AI skills.

For non-trivial changes, establish an implementation plan before modifying files.

## Implementation workflow

1. Understand the requested behavior.
2. Inspect existing code.
3. Prefer existing components and utilities.
4. Implement minimal, focused changes.
5. Add or update appropriate tests.
6. Update documentation when behavior or architecture changes.
7. Run verification.

## Verification

- Run `pnpm check` when available.
- Run relevant tests.
- Run the production build.
- Run linting and type checks when available.
- Verify UI changes where appropriate.

Do not invent package scripts. Inspect `package.json` first.

Never claim tests, checks, or builds passed without actually running them.

Use the `verification-before-completion` skill before reporting completion when relevant.

### Static analysis

Run `pnpm dlx fallow --fail-on-issues` to check unused code, duplication, and
complexity. `.fallowrc.jsonc` includes the handwritten `build/` environment
validation code, which Fallow otherwise treats as generated output, and excludes
agent tooling under `.agents/`. Keep internal helpers and types private and prune
unused copied UI components rather than broadly ignoring their exports.

Large-function, churn, and change-coupling reports are review signals. In
particular, tests that exercise PDF output can change alongside the preview
without needing a direct import between their modules.

## Non-trivial implementation tasks

Before implementation, provide:

1. Understanding of the requested functionality
2. Proposed implementation approach
3. Files and modules expected to change
4. Potential risks and trade-offs

After implementation, summarize:

- What changed
- Important architectural decisions
- Tests and checks executed
- Remaining limitations or follow-up work

## Agent collaboration rules

- Inspect the current code before proposing changes.
- Do not assume planned features already exist.
- Do not invent APIs, dependencies, or package scripts.
- Do not overwrite unrelated user changes.
- Do not make broad changes without justification.
- Do not introduce backend functionality, authentication, subscriptions, or paid feature restrictions.
- Do not add third-party integrations without approval.
- Do not modify project architecture without a clear reason.

## Conflicting instructions

When instructions conflict, use this order:

1. Explicit instructions from the user for the current task
2. Project-specific architectural decisions and documentation
3. `AGENTS.md`
4. Existing code conventions
5. General coding best practices

If an architectural decision is unclear and materially affects implementation, ask before making an irreversible choice.
