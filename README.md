# bubbles-verse

Monorepo for personal web apps and shared frontend packages. Installs run through **Bun workspaces**; cross-workspace tasks run through **Turborepo**.

## Requirements

| Tool    | Version                        | Notes                                               |
| ------- | ------------------------------ | --------------------------------------------------- |
| Node.js | 22.22.2+ (22.x), 24.15+ (24.x) | [`.nvmrc`](.nvmrc) pins `24.24.0` for local parity. |
| Bun     | `1.4.5`                        | Declared as the root `packageManager`.              |

## First-time setup

```bash
nvm install
bun --version
bun install
```

Use the Bun version in the requirements table. The `packageManager` field records the expected version. Running `bun install` uses the binary on your PATH.

Root installs use [`bunfig.toml`](bunfig.toml) to require a 3-day minimum package release age.

Run dependency installs and adds from the repository root only. For workspace dependencies, prefer Bun's root-level filter syntax instead of changing into an app or package folder first:

```bash
bun add <dependency> --filter=<workspace-name>
bun add -d <dependency> --filter=<workspace-name>
```

Shared framework versions live in the root `catalog` field. Workspaces should
reference `next`, React, React DOM, React types, `eslint-config-next`,
`@next/mdx`, and the React Compiler with `catalog:` so patch/security updates
only require one root version change plus `bun install`.
Shared tooling and test runner versions live in named `tooling` and `testing`
catalogs and should be referenced with `catalog:tooling` or `catalog:testing`.
Shared database, icon, and Editor.js package groups live in the `database`,
`icons`, and `editorjs` catalogs.
Shared Markdown and syntax-highlighting packages live in the `markdown` catalog.
Shared forms, validation, UI runtime, Supabase, Cloudinary,
Node-type, and app-runtime package groups live in their matching named catalogs.

For Next.js maintenance updates, run the official Next codemod in each Next app workspace, then run one root install so Bun can consolidate the lockfile:

```bash
cd apps/<next-app>
bunx @next/codemod@canary upgrade latest
cd ../..
bun install
```

Sanity check one workspace:

```bash
bunx turbo run typecheck --filter=it-counts
```

## Daily commands

Run from the repository root unless you are intentionally working inside one app or package.

| Script                         | What it does                                      |
| ------------------------------ | ------------------------------------------------- |
| `bun run dev`                  | Starts every workspace that exposes `dev`.        |
| `bun run build`                | Builds the dependency graph in `^build` order.    |
| `bun run lint`                 | Runs the lint graph.                              |
| `bun run test`                 | Runs every workspace `test` script through Turbo. |
| `bun run format:check:changed` | Checks tracked working changes with Prettier.     |
| `bun run format:changed`       | Formats tracked working changes.                  |
| `bun run file-length:check`    | Checks the length of changed source files.        |
| `bun run format:check`         | Checks all supported tracked files.               |
| `bun run format`               | Formats all supported tracked files.              |
| `bun run typecheck`            | Runs `tsc --noEmit` where configured.             |

On machines with little free memory or few CPU cores, start with `bun run test:serial` or `bun run build:serial` to run one workspace at a time. For two concurrent workspaces, use `bun run test:limited` or `bun run build:limited`. See [running checks locally](docs/development/tooling.md#running-checks-locally) for worker limits and focused checks.

For a branch review, append `--base origin/dev` to the changed-file commands. See [Code quality](docs/development/tooling.md#code-quality) for the scope of each check. [React Doctor](docs/development/react-doctor.md) runs separately on pull requests to `dev` and `main`.

Single-workspace examples:

```bash
bunx turbo dev --filter=it-counts
bunx turbo build --filter=teacherbuddy
bunx turbo lint --filter=@bubbles/ui
bunx turbo test --filter=@bubbles/markdown-editor
```

## Repository layout

See [app data in Supabase](docs/contracts/application-data.md) for per-app development and production schemas.

```text
apps/
  it-counts/          Local-first walking XP tracker (Next.js 16, Zustand, Vitest, PWA)
  website/            Personal website (career timeline and projects)
  portfolio_old/      Previous site, retained as an inactive reference
  teacherbuddy/       Classroom tools (localStorage, reducer/context, Vitest)
  the-coding-vault/   CMS-style app (Drizzle, PostgreSQL, MDX, Editor.js)
packages/
  @bubbles/cloudinary       Shared server-side image uploads
  @bubbles/ui               Shared components, globals.css, hooks, utilities
  @bubbles/ai-ui            Model and reasoning selection, local ChatGPT connection UI
  @bubbles/theme            Shared ThemeProvider, ThemeToggle, transitions
  @bubbles/footer           Shared footer and links to the central app notices
  @bubbles/social-cards     Local artwork, metadata and link previews from next/og
  @bubbles/website-content  Project copy limits shared by Dashboard and Website
  @bubbles/eslint-config    Flat ESLint presets
  @bubbles/typescript-config Shared tsconfig bases
```

Dependency rule: apps may depend on packages; packages must not import app code.

## Documentation map

| Scope                             | Start here                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Monorepo overview and setup       | [`docs/README.md`](docs/README.md)                                                                                                   |
| Markdown package remediation plan | [`docs/contracts/markdown-packages-remediation-plan-2026-04-13.md`](docs/contracts/markdown-packages-remediation-plan-2026-04-13.md) |
| Generated repo knowledge snapshot | [`docs/archive/repository-scan-2026-04/index.md`](docs/archive/repository-scan-2026-04/index.md)                                     |
| Coding and documentation rules    | [`AGENTS.md`](AGENTS.md)                                                                                                             |
| Story implementation artifacts    | `_bmad-output/implementation-artifacts/*.md`                                                                                         |
| Cross-cutting changes only        | [`CHANGELOG.md`](CHANGELOG.md)                                                                                                       |
| `it-counts` app docs              | [`apps/it-counts/README.md`](apps/it-counts/README.md)                                                                               |

## Workspace notes

- `it-counts` is the most local-first app in the repo: app state lives in `localStorage`, UI state in Zustand, and installability is handled through a custom service worker.
- `website` runs without environment variables.
- `the-coding-vault` uses server-side integrations and environment variables.
- `teacherbuddy` and `it-counts` both ship Vitest suites, but their state models differ: reducer/context vs Zustand stores.
- Use the shared UI, theme and [footer](packages/footer/README.md). Before publishing a new app, [register its legal and privacy notices](docs/contracts/app-notices.md).
- Story files in `_bmad-output/implementation-artifacts/` should explicitly tell implementers to follow `AGENTS.md`.

## Common issues

- Turbo cache looks wrong after adding a build-time env var: update [`turbo.json`](turbo.json) `tasks.build.env` and `tasks.dev.env`.
- A workspace import cannot be resolved: rerun `bun install` from the repo root, not from one app.
- A dev server hostname does not resolve: check the workspace `dev` script in its `package.json`; some apps bind to fixed `*.mrbubbles.test` hosts and ports.

See [`docs/development/troubleshooting.md`](docs/development/troubleshooting.md) for more detail.

## License

The original software in this repository is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE). Bubbles-Verse branding, mascots, artwork, personal content, and other non-code assets are excluded. See the [license scope](LICENSE-SCOPE.md) for the applicable terms, third-party notices, and earlier MIT distributions.
