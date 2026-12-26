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

### Documentation and task caches

Lint, typecheck and test exclude each workspace’s `README.md`, `CHANGELOG.md`, `AGENTS.md` and `docs/**/*.md` from their task inputs. Turbo also hashes dependencies of the repository root globally. For example, editing `packages/typescript-config/README.md` can still invalidate all checks. Build and formatting inputs are unchanged.

Keep fixtures and application content outside those documentation paths. If a check starts reading a documentation file, restore that input in [the task configuration](../../turbo.json).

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

Use `bun run test`, `bun run build`, `bun run typecheck` and `bun run lint` from the root. The [launcher](../../scripts/run-checks.mjs) samples [available CPU parallelism](https://nodejs.org/api/os.html#osavailableparallelism) and [memory available to the process](https://nodejs.org/api/process.html#processavailablememory) once at startup. Start one heavy command at a time. A running command keeps its initial limits.

The first matching row sets the defaults. Both thresholds must be met. In an interactive terminal the launcher reports the detected capacity and selected limits. These thresholds guide scheduling and do not define hardware requirements.

| Available resources               | Concurrent test, typecheck or lint tasks | Vitest workers per task | Concurrent app builds |
| --------------------------------- | ---------------------------------------: | ----------------------: | --------------------: |
| At least 8 logical CPUs and 8 GiB |                                        4 |                       2 |                     2 |
| At least 4 logical CPUs and 4 GiB |                                        2 |                       2 |                     1 |
| Less, or a missing measurement    |                                        1 |                       1 |                     1 |

Next.js manages its own workers inside each build. The Vault uses Bun's test runner. Total memory use can still vary. Development servers keep running, so `bun run dev` keeps its existing behavior. Start just the app you need, for example `bunx turbo dev --filter=it-counts`.

### Manual limits

- `bun run test:serial` and `bun run build:serial` run one workspace at a time. The serial test command uses one Vitest worker.
- `bun run test:limited` and `bun run build:limited` allow two workspace tasks. The limited test command allows two Vitest workers per task.
- Turbo flags such as `bun run lint --concurrency=1` and `bun run typecheck --concurrency=2` take precedence over `TURBO_CONCURRENCY`, which overrides automatic workspace selection. Automatic tests respect a lower `VITEST_MAX_WORKERS` value. The manual test commands set their own worker count.

All modes run the same tasks and can reuse cached results. Direct Turbo and individual workspace commands bypass the launcher. Run `bun run test:parallelism` to check the thresholds and CLI integration.

## Transitive security updates

The root Bun overrides apply to two specific parent packages. The Editor.js toggle tool requests UUID 9 and resolves to the maintained CommonJS-compatible 11.x fix. Drizzle Kit’s legacy TypeScript loader resolves its esbuild transform dependency to the patched 0.25.x line. Recheck both parent ranges on maintenance updates and remove the overrides when the parents adopt patched dependencies.
