<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## General

- When creating new components, libraries, hooks, etc., think about grouping it into a folder structure that makes sense; don't just throw it into the respective resources folder.

## UI/UX

- Reuse existing components from `@bubbles/ui` first. Build new UI components on shadcn primitives. If you need a component from the shadcn registry, add it with the official shadcn CLI.
- Keep shared components compatible with the apps that use them. Put app-specific behavior in the app unless it belongs in the shared API.
- Design mobile-first and verify the result at narrow and wide viewport sizes.

## Verification and merges

- Verify the changed behavior with relevant tests and, for affected UI interactions, a real browser check. Report what you tested and what remains unverified.
- Coordinate full checks across agents working on the same revision. Start with focused tests. Root checks [choose parallelism automatically](docs/development/tooling.md#running-checks-locally) at startup. Run heavy commands one at a time to avoid overlapping their resource estimates. Check existing review status before requesting another run. A quota error means the review did not run.
- Before marking a PR ready to merge, verify that all required CI checks have passed for its latest commit. Investigate failures and fix the underlying issue. Do not disable checks, weaken assertions, or suppress findings just to make CI pass.
- For a suspected false positive, show evidence and propose a narrow exception for review. Only an owner may explicitly approve a one-time merge bypass for a specific PR and named check. Document why and what remains unverified. A bypass is not a pass.
- Use React Doctor's PR checks by default. For local diagnosis or an explicit audit, follow [the repo's React Doctor workflow](docs/development/react-doctor.md). Do not repeat the full CI scan locally for routine changes.

## Documentation

- At the end of a coherent slice or feature, update the relevant documentation so developers can understand the changed system, its contracts, and its usage. Update README and CHANGELOG where appropriate. Batch related documentation changes rather than updating every document after each intermediate fix. Do not expand this into unrelated documentation work.
- Documentation and changelogs must live close to the code they describe.
- Keep docs concise, human readable, and aligned with the codebase.
- Prefer small, focused files over large ones.
- Root:
  - `docs/` documents only monorepo-wide architecture, setup, tooling, and cross-cutting contracts.
  - `docs/README.md` is the navigation entrypoint.
  - explicitly approved repository planning artifacts may live under `docs/superpowers/`.
  - `README.md` (overview, setup, structure)
  - `CHANGELOG.md` (only cross-cutting changes)
- Apps/Packages:
  - document their own logic, usage, and changes.
  - scoped changes only.
  - own `README.md`
  - own `CHANGELOG.md`
  - own `docs/` (e.g. `apps/*/docs/`, `packages/*/docs/`)
- Inside a `docs/` folder, use stable topic folders such as `contracts/`, `architecture/`, `design/`, `development/`, `operations/`, or `archive/` only when current content needs them.
