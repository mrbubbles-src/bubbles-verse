---
name: repository-audit
description: 'Run only when the user explicitly invokes repository-audit (for example $repository-audit or /repository-audit) to select a measurable improvement audit.'
disable-model-invocation: true
---

# Repository improvement audit

Conduct evidence-based improvement work, not an open-ended refactor. Use the user's language. This skill is manual-only. If it was loaded implicitly or a different task merely mentions auditing, do not start an audit; wait for explicit user invocation. Once invoked, agents may help with selected modes within the user-authorized scope.

## 1. Ask before auditing

First ask: **What do you want to check?** Offer these numbered choices (multiple selections allowed):

1. [Compute](references/compute.md) — CPU, RAM, disk, parallelism and local/cloud resource use.
2. [Agent tooling](references/tooling.md) — slow tool calls, excessive output, repeated work and developer feedback loops.
3. [Runtime & costs](references/runtime.md) — app startup, navigation, rendering, network, DB, caching and hosting.
4. [Code quality](references/slop.md) — redundant, unused, obsolete or needlessly complex code.
5. [Tests](references/tests.md) — speed, flakiness, duplicate/ineffective tests and regression coverage.
6. [CI/CD](references/ci.md) — elapsed time, cost and efficient build/test jobs.
7. Everything — combine 1–6, deduplicate findings and sequence shared work.

If the user already explicitly selected a scope, acknowledge that choice instead of asking again. Never interpret a bare skill invocation as Everything. Also establish whether the user wants a report only, or separate PRs for demonstrated low-risk improvements; default to report only if unclear. In PR mode, create focused PRs for demonstrably unused code, redundant tests and ineffective test setup when independent counterchecks prove the change is low-risk and no meaningful coverage or behavior is lost. Ask before uncertain deletions, reduced coverage, medium/high-risk changes or changes to product behavior, data, permissions, billing or infrastructure. No PR merging, deployment, production changes, paid services or destructive operations are implied by running this skill.

## 2. Establish the baseline

- Read applicable AGENTS.md and project documentation. Record exact repo, branch/commit and dirty state; use the intended development target or ask if ambiguous. Check existing open/merged/rejected PRs, prior audit reports, and recent changes before proposing work. Don't redo settled work; a new counterexample may justify reopening it.
- Inspect repository and available relevant agent history, CI runs and provider metrics within scope. If history or hosting bills are unavailable, explicitly distinguish the gap from evidence and keep moving on the accessible code. Do not copy secrets or personal data into reports.
- Measure before touching code and select comparable follow-up measurements. State scenario, environment, commands, sample size, cold/warm caches, and measured outcome. Real user latency, CPU, peak RSS, network bytes, CI wall-clock and billed usage are distinct. Do not infer dollars from elapsed time or installed package sizes.
- Use suitable independent agents if available; otherwise perform a separate skeptical pass yourself. Adapt concurrency to actual resources and avoid competing measurements, shared database targets, overlapping file edits and rate-limit pressure. Native cloud task isolation may already be sufficient; follow repo worktree conventions and never touch an unrelated working tree.

Read only the linked reference files for the modes selected in step 1. Do not load other mode references. For Everything, read all six as each becomes relevant. In Everything, combine overlapping investigations (e.g. CI and tests, compute and tooling) and establish shared baselines once. Prioritize high-frequency flows and severe defects, then compare gain to risk and added complexity. No forced 10x win, 50% deletion target, arbitrary large agent swarm or expensive repeat runs.

## 3. Challenge and validate

For each candidate, try to disprove the improvement: check callers (including dynamic/config/build/test/CI consumers), realistic bad conditions and regression risks. Verify business rules and role boundaries with representative examples. Cache optimizations must handle invalidation, withdrawal, offline/failure/recovery and actual host behavior; do not trade correctness or accessibility for speed. For resource-saving commands, retain normal behavior and make reduced parallelism explicitly optional unless a measured case justifies another approved default.

Only implement if the selected delivery mode permits it and the gain survives counterchecks. Prefer one focused PR per independent change against the development target. Use repository commit/PR skills when available. Run focused tests and relevant integration/build/browser checks on each exact candidate. In PR mode, finally combine all proposed, compatible PR heads on a separate integration/test branch based on the current development target, resolve overlaps without changing intent, and run the complete applicable test suite, type/lint/build checks and representative browser/integration checks on that exact combined tree. Report excluded or conflicting PRs and failed/unavailable checks explicitly. If a change follows, rerun affected checks and any necessary full integrated checks. Do not merge to dev or release branches without separate authorization. Distinguish cached, synthetic/local, and hosted checks; a green check for another app is not hosted verification. Keep regression tests that detect real bugs; never bypass or weaken CI to obtain a faster run. Do not create real production test data, use uncontrolled development data for destructive tests, or trigger real external sends. Scope temporary test resources precisely, clean them and task-owned processes up, and preserve the user's files and branches. Stop when no further material improvement within scope is supported, or at the user's defined budget.

## 4. Deliver a decision-ready report

Start with a short, plain-language decision summary in the user’s language. Group internal test/tooling/CI improvements and separate: ready for dev review, actual product decisions requiring the user, optional later ideas, and rejected/no-action items. Do not make the user hunt through detailed reports or decide implementation details the agent can verify. Include a prioritized list of precisely which PRs are recommended, which are not, what has already passed (including the combined branch) and which concrete checks are still missing. A technical review is not an unspecified task for the user.

For each material finding, rank measured benefit, frequency, risk (low/medium/high) and confidence. Include:

- Where the user sees it: app, role, actual menu/page/panel/action; explicitly say internal-only for tests, tooling and CI. Explain what happens today, what changes for the user, and what stays unchanged. Add file/flow and PR link or report-only status; use the mode's label at the top of PR descriptions.
- Before/after or baseline-only metric with evidence; state whether inferred, measured or unknown. Include adverse results and scope limitations.
- Risk, worst credible regression, how it was tested and remaining checks; local/CI/hosted evidence separately.
- Give a plain-language recommendation and reason: accept, revise, defer or reject. If a human decision is genuinely needed, state the specific question, who is affected, concrete options and their consequences; otherwise say “no product decision needed” and identify only any actual approval/check still outstanding. Separate real bugs from optimization ideas. List work ruled out, coverage limits and production readiness without implying authorization.

Keep the main summary short enough to make decisions without opening any appendix. Put detailed measurements, file lists and reproducible evidence in linked Markdown or an interactive local report for large audits. Never put credentials or sensitive test fixtures in it.
