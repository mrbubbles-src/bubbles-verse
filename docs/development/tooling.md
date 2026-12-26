# Tooling

## Bun

- Install once at the repo root with `bun install`.
- Prefer `bun run <script>` inside a workspace and `bunx turbo ...` from the root.
- Next apps in this repo typically run through `bun --bun next ...`.

## Turborepo

Configuration lives in [`turbo.json`](../../turbo.json).

| Task        | Behavior                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `build`     | Runs in dependency order via `^build`                                                             |
| `dev`       | Persistent, uncached                                                                              |
| `lint`      | Runs through the lint graph                                                                       |
| `typecheck` | Runs through the typecheck graph                                                                  |
| `format`    | `turbo run format` runs workspace scripts. The root `bun run format` command uses the shared CLI. |

### Useful filters

```bash
bunx turbo dev --filter=it-counts
bunx turbo run lint typecheck --filter=teacherbuddy
bunx turbo build --filter=teacherbuddy
bunx turbo lint --filter=@bubbles/theme
```

Use package names from `package.json`, not guessed folder aliases.

## Environment hashing

Turbo hashes declared `env` keys for `build` and `dev`. If a workspace starts reading a new build-time env var, add it to both env lists in [`turbo.json`](../../turbo.json).

## ESLint

Shared presets live in `@bubbles/eslint-config`:

- `./base`
- `./next-js`
- `./react-internal`

Apps consume the Next preset; internal packages consume the React/library preset.

## TypeScript

Shared compiler baselines live in `@bubbles/typescript-config`:

- `base.json`
- `nextjs.json`
- `react-library.json`

## Code quality

[Code quality](../../.github/workflows/code-quality.yml) calls [mrbubbles-src/ci-checks](https://github.com/mrbubbles-src/ci-checks) on every pull request. File Length Check and Prettier report separately. They compare the PR head with the merge base of its target. A manual run or a feature-branch push changing the workflow or its configuration compares against `origin/dev`. The workflow has read-only access and never rewrites a branch. [React Doctor](react-doctor.md) runs independently.

Run these commands from the repository root to reproduce a pull request targeting `dev`. Substitute the actual target branch when needed.

```sh
bun run file-length:check --base origin/dev
bun run format:check:changed --base origin/dev
bun run format:changed --base origin/dev
```

Only the last command writes files. With `--base`, the CLI selects committed branch changes and reads the current working copies of those files. Without `--base`, the three commands cover tracked changes since HEAD, including staged additions. Stage new files first. `bun run format:check` and `bun run format` cover all tracked files supported by Prettier. Review unrelated working changes before using the full formatter.

The source check reports a notice for 801–810 lines and fails above 810. It covers handwritten JS and TS sources, including JSX, TSX, CommonJS and ESM. It skips tests and generated output. [The archive exclusion](../../.filelengthignore) keeps the retired portfolio outside this check. Tests still go through Prettier.

Keep the GitHub dependency in [package.json](../../package.json) and the reusable workflow on the same full commit SHA. When updating them, refresh `bun.lock` with `bun install`, then run both read-only checks. The central repository owns the CLI tests.

### Prettier

- Root config: [`.prettierrc`](../../.prettierrc)
- Plugins: import sorting + Tailwind class sorting
- Tailwind sorting resolves through `packages/ui/src/styles/globals.css`

## Running checks locally

For a single workspace, start with the relevant test files. For example, run `bun run --filter "@bubbles/ui" test __tests__/pagination.test.tsx --maxWorkers=1` from the root. Include consumers when changing shared behavior. Coordinate parallel reviews so one person or agent owns the full run and shares its result for the same commit.

Choose a column based on available CPU and memory. On a smaller or busy machine, run one command at a time from the serial column. Lower concurrency can increase elapsed time. Each column runs the same tasks and can reuse the same cached results.

| Check | Serial                              | Limited                             | Default             |
| ----- | ----------------------------------- | ----------------------------------- | ------------------- |
| Tests | `bun run test:serial`               | `bun run test:limited`              | `bun run test`      |
| Build | `bun run build:serial`              | `bun run build:limited`             | `bun run build`     |
| Types | `bun run typecheck --concurrency=1` | `bun run typecheck --concurrency=2` | `bun run typecheck` |
| Lint  | `bun run lint --concurrency=1`      | `bun run lint --concurrency=2`      | `bun run lint`      |

Serial runs one workspace task at a time with one Vitest worker. Limited allows up to two workspace tasks with up to two Vitest workers each. Both test variants explicitly export `VITEST_MAX_WORKERS` inside [Bun's script shell](https://bun.com/docs/runtime) so the chosen limit overrides an inherited value for that run only. Turbo passes it to the workspaces. Use the same `bun run` commands in PowerShell and Unix shells.

Next.js still controls workers within a single build. The Vault uses Bun's test runner. These limits do not cap total processes or memory. For local development, start only the app you need, for example `bunx turbo dev --filter=it-counts`.

## Transitive security updates

The root Bun overrides apply to two specific parent packages. The Editor.js toggle tool requests UUID 9 and resolves to the maintained CommonJS-compatible 11.x fix. Drizzle Kit’s legacy TypeScript loader resolves its esbuild transform dependency to the patched 0.25.x line. Recheck both parent ranges on maintenance updates and remove the overrides when the parents adopt patched dependencies.
