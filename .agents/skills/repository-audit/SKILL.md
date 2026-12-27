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
7. Reliability & data integrity — correctness of business rules, concurrent updates, incomplete operations, safe releases, unnoticed failures and conflicting data. If selected, ask which of the following subtopics (one, several, or all):
   - A. [States and business rules](references/reliability-states.md)
   - B. [Retries and concurrent writes](references/reliability-concurrency.md)
   - C. [Interrupted multi-step operations](references/reliability-recovery.md)
   - D. [Deployment compatibility](references/reliability-deploy.md)
   - E. [Silent failures](references/reliability-observability.md)
   - F. [Sources of truth](references/reliability-data.md)
8. Everything — combine 1–7 (including all six reliability subtopics), deduplicate findings and sequence shared work.

If the user already explicitly selected a scope, acknowledge that choice instead of asking again. Never interpret a bare skill invocation as Everything. Also establish whether the user wants a report only, or separate PRs for demonstrated low-risk improvements; default to report only if unclear. In PR mode, create focused PRs for demonstrably unused code, redundant tests and ineffective test setup when independent counterchecks prove the change is low-risk and no meaningful coverage or behavior is lost. Ask before uncertain deletions, reduced coverage, medium/high-risk changes or changes to product behavior, data, permissions, billing or infrastructure. No PR merging, deployment, production changes, paid services or destructive operations are implied by running this skill.

### Reliability and authorized access

Reliability checks concern the user's own or explicitly authorized repository and controlled dev/staging data. Review business correctness and recovery, not attempts to bypass access controls. Start with read-only code/contract review; validate permitted findings in an isolated test environment. If any step is outside authorization, requires security-specific access, or is refused by the platform, stop that step. Continue only independent permitted work. Never try to evade a refusal by rewording, switching models/agents/tools or executing elsewhere. When the platform explicitly identifies a trusted-access requirement for authorized security assessment, explain the affected step and tell the user that official trusted access (e.g. Daybreak, if offered and available to them) is required. The user must decide whether to use that authorized feature; do not enable it, predict a future refusal, claim it guarantees access, or make it a prerequisite for ordinary reliability work. If access remains unavailable, mark the step blocked and document the limitation. Report a suspected false positive honestly; use official feedback if appropriate.

## 2. Establish the baseline

- Read applicable AGENTS.md and project documentation. Record exact repo, branch/commit and dirty state; use the intended development target or ask if ambiguous. Check existing open/merged/rejected PRs, prior audit reports, and recent changes before proposing work. Don't redo settled work; a new counterexample may justify reopening it.
- Inspect repository and available relevant agent history, CI runs and provider metrics within scope. If history or hosting bills are unavailable, explicitly distinguish the gap from evidence and keep moving on the accessible code. Do not copy secrets or personal data into reports.
- Measure before touching code and select comparable follow-up measurements. State scenario, environment, commands, sample size, cold/warm caches, and measured outcome. Real user latency, CPU, peak RSS, network bytes, CI wall-clock and billed usage are distinct. Do not infer dollars from elapsed time or installed package sizes.
- Use suitable independent agents if available; otherwise perform a separate skeptical pass yourself. Adapt concurrency to actual resources and avoid competing measurements, shared database targets, overlapping file edits and rate-limit pressure. Native cloud task isolation may already be sufficient; follow repo worktree conventions and never touch an unrelated working tree.

Read only the linked reference files for the modes selected in step 1. Do not load other mode references. For Reliability, read only the chosen subtopic references. For Everything, read all six improvement references and all six reliability references as each becomes relevant. Finish the selected reliability read-only review and skeptical finding validation before writing any reliability fixes. In Everything, combine overlapping investigations (e.g. CI and tests, compute and tooling) and establish shared baselines once. Prioritize high-frequency flows and severe defects, then compare gain to risk and added complexity. No forced 10x win, 50% deletion target, arbitrary large agent swarm or expensive repeat runs.

## 3. Challenge and validate

For each candidate, try to disprove the improvement: check callers (including dynamic/config/build/test/CI consumers), realistic bad conditions and regression risks. Verify business rules and role boundaries with representative examples. Cache optimizations must handle invalidation, withdrawal, offline/failure/recovery and actual host behavior; do not trade correctness or accessibility for speed. For resource-saving commands, retain normal behavior and make reduced parallelism explicitly optional unless a measured case justifies another approved default.

Only implement if the selected delivery mode permits it and the gain survives counterchecks. Prefer one focused PR per independent change against the development target. Use repository commit/PR skills when available. Run focused tests and relevant integration/build/browser checks on each exact candidate. In PR mode, finally combine all proposed, compatible PR heads on a separate integration/test branch based on the current development target, resolve overlaps without changing intent, and run the complete applicable test suite, type/lint/build checks and representative browser/integration checks on that exact combined tree. Report excluded or conflicting PRs and failed/unavailable checks explicitly. If a change follows, rerun affected checks and any necessary full integrated checks. Do not merge to dev or release branches without separate authorization. Distinguish cached, synthetic/local, and hosted checks; a green check for another app is not hosted verification. Keep regression tests that detect real bugs; never bypass or weaken CI to obtain a faster run. Do not create real production test data, use uncontrolled development data for destructive tests, or trigger real external sends. Scope temporary test resources precisely, clean them and task-owned processes up, and preserve the user's files and branches. Stop when no further material improvement within scope is supported, or at the user's defined budget.

## 4. Deliver a decision-ready report

Start with a short, plain-language decision summary in the user’s language. Group internal test/tooling/CI improvements and separate: ready for dev review, actual product decisions requiring the user, optional later ideas, and rejected/no-action items. Do not make the user hunt through detailed reports or decide implementation details the agent can verify. Include a prioritized list of precisely which PRs are recommended, which are not, what has already passed (including the combined branch) and which concrete checks are still missing. A technical review is not an unspecified task for the user.

For each material finding, rank measured benefit or user/data impact, frequency or plausible exposure, risk (low/medium/high) and confidence. For reliability, lead with demonstrated impact, then likelihood and recovery; separate observed failures from hypotheses and explicitly identify which test would fail and which evidence supports the expected rule. Include:

- Where the user sees it: app, role, actual menu/page/panel/action; explicitly say internal-only for tests, tooling and CI. Explain what happens today, what changes for the user, and what stays unchanged. Add file/flow and PR link or report-only status; use the mode's label at the top of PR descriptions.
- Before/after or baseline-only metric with evidence, or for correctness issues the violated invariant and an observed reproducible outcome; state whether inferred, measured or unknown. Include adverse results and scope limitations.
- Risk, worst credible regression, how it was tested and remaining checks; local/CI/hosted evidence separately.
- Give a plain-language recommendation and reason: accept, revise, defer or reject. If a human decision is genuinely needed, state the specific question, who is affected, concrete options and their consequences; otherwise say “no product decision needed” and identify only any actual approval/check still outstanding. Separate real bugs from optimization ideas. List work ruled out, coverage limits and production readiness without implying authorization.

Keep the main summary short enough to make decisions without opening any appendix. Put detailed measurements, file lists and reproducible evidence in linked Markdown or an interactive local report for large audits. Never put credentials or sensitive test fixtures in it.
