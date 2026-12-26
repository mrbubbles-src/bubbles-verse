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

Build and dev tasks inherit `VERCEL_ENV` and `VERCEL_TARGET_ENV` from the root. Both affect public discovery documents. Preserve `$TURBO_EXTENDS$` when adding app-specific variables.

### Documentation and task caches

Lint, typecheck and test exclude each workspace’s `README.md`, `CHANGELOG.md`, `AGENTS.md` and `docs/**/*.md` from their task inputs. Turbo also hashes dependencies of the repository root globally. For example, editing `packages/typescript-config/README.md` can still invalidate all checks. Build and formatting inputs are unchanged.

Keep fixtures and application content outside those documentation paths. If a check starts reading a documentation file, restore that input in [the task configuration](../../turbo.json).

### Useful filters

```bash
bunx turbo dev --filter=it-counts
bunx turbo run build lint typecheck --filter=teacherbuddy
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

Use `bun run test` and `bun run build` as usual. On a smaller or busy machine, the following commands run the same tasks with less parallel work. They can reuse the same cached results.

| Optional command        | Concurrent workspaces | Vitest workers per workspace |
| ----------------------- | --------------------: | ---------------------------: |
| `bun run test:serial`   |                     1 |                            1 |
| `bun run test:limited`  |                     2 |                            2 |
| `bun run build:serial`  |                     1 |                            — |
| `bun run build:limited` |                     2 |                            — |

These are upper limits for one command. The test scripts override `VITEST_MAX_WORKERS` for that run only. The Vault uses Bun’s test runner. Next.js manages its own workers within each build. Memory use can still vary, and lower concurrency may take longer.

Start with focused tests, for example `bun run --filter "@bubbles/ui" test __tests__/pagination.test.tsx --maxWorkers=1`. When several agents work on the same revision, have one run the full checks and share the results.

When repeating `test:limited` with a warm Turbo cache, you can optionally skip cached logs. This POSIX shell command keeps the same worker limits.

```sh
VITEST_MAX_WORKERS=2 bunx --no-install turbo run test --concurrency=2 --output-logs=new-only -- --run
```

Cache hits still show their task names and hashes. For final verification, run `bun run test:limited` with full output so cached warnings stay visible. Put Turbo options before `--` because the root test scripts already pass everything after it to the test runners.

## Transitive security updates

The root Bun overrides apply to two specific parent packages. The Editor.js toggle tool requests UUID 9 and resolves to the maintained CommonJS-compatible 11.x fix. Drizzle Kit’s legacy TypeScript loader resolves its esbuild transform dependency to the patched 0.25.x line. Recheck both parent ranges on maintenance updates and remove the overrides when the parents adopt patched dependencies.
