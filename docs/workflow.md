# Development Workflow

## Before making changes

1. Inspect the relevant source, configuration, and topic guides linked from [AGENTS.md](../AGENTS.md).
2. Identify affected modules, dependency boundaries, and reusable components.
3. Select relevant skills from the available skill descriptions; repository skills live under `.agents/skills/`.
4. For non-trivial implementation, state the intended behavior, approach, affected modules, and material risks before editing.

## Implementation

- Make focused changes that preserve unrelated user work.
- Add or update tests for behavioral changes; use the `test-driven-development` skill when appropriate.
- Update the owning documentation when behavior or architecture changes.
- Follow [testing.md](testing.md) for verification commands and browser checks.
- Use the `verification-before-completion` skill before reporting success.
- Summarize the result, checks actually run, and remaining limitations.

## Documentation maintenance

- Keep repository-wide constraints and entry points in [AGENTS.md](../AGENTS.md).
- Keep detailed rules in their owning topic guide; link to those rules instead of copying them.
- Keep setup and the implemented feature overview in [README.md](../README.md); label planned features separately.
- Verify documented commands against `package.json`, paths against the working tree, and behavior against source and tests.
- Treat dated test reports as historical evidence, not proof that the current checkout passes.
- If documentation conflicts with code, identify the discrepancy. Correct clear documentation drift; seek clarification when intended behavior is uncertain.

## Conflicting instructions

The precedence and irreversible-decision rules live in [AGENTS.md](../AGENTS.md#conflicts).
