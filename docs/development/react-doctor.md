# React Doctor

Run from the root after `bun install --frozen-lockfile`. The workspace scripts use the exact React Doctor release in the root manifest.

| Command                                            | Purpose                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| `bun run doctor`                                   | Scan every active Bun workspace, including non-React packages.          |
| `bun run doctor:changed --base origin/dev`         | Compare findings with a local Git ref. Includes untracked source files. |
| `bun run doctor --json > /tmp/bubbles-doctor.json` | Keep a full local report, including file-level evidence.                |
| `bun run test:doctor`                              | Verify discovery, offline options and report validation.                |

The full inventory and comparison are independent. The second catches findings introduced by a change. It may legitimately contain no projects. For a full scan the workspace list must match the root manifest. A package containing only JSON configuration can have zero source files. `apps/portfolio_old` remains outside the workspace graph. Coding Vault stays visible even while its redesign is pending.

[The runner](../../scripts/react-doctor.mjs) expands workspace globs and passes the paths explicitly because automatic discovery skips some packages without React. It validates the scanner version, scope, comparison base, coverage, completion and diagnostic counts. A skipped workspace, inconsistent file list or diagnostic totals, or a missing comparison baseline fails the command. An empty comparison with a valid baseline succeeds. Errors block the command and warnings remain visible. Inspect the diagnostic and source before changing a rule. No exclusions or acceptances from another repository are applied.

The scanner runs without cached results, telemetry, remote scoring, sharing or Socket dependency queries. Dependency audits remain separate. Existing local Next.js build output may affect artifact checks. Check flagged locations against the current build and source before concluding a secret is present.

[GitHub Actions](../../.github/workflows/react-doctor.yml) runs a full inventory and a comparison with the actual base commit for pull requests to `dev` and `main`. Dispatching the workflow manually runs the full inventory. It has read-only repository permissions. Reports stay local to the job.

When upgrading, run `bun add -d --exact react-doctor@<version>` from the root. Recheck both report modes, script tests, a full scan and a changed scan against an available Git reference.
