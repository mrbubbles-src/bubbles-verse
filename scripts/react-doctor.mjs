import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const filename = fileURLToPath(import.meta.url);
const root = dirname(dirname(filename));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** Include non-React packages too. Doctor's automatic discovery skips some Bun workspaces. */
export function workspacePaths() {
  return globSync(manifest.workspaces, { cwd: root })
    .filter((name) => existsSync(join(root, name, 'package.json')))
    .map((name) => name.replaceAll('\\', '/'))
    .sort();
}

/** Build an offline source scan. Use the same rules locally and in pull requests. */
export function scanOptions(paths, base) {
  return [
    '--project',
    paths.join(','),
    '--scope',
    base ? 'changed' : 'full',
    ...(base ? ['--base', base, '--include-untracked'] : []),
    '--yes',
    '--json',
    '--no-cache',
    '--no-parallel',
    '--no-telemetry',
    '--no-score',
    '--no-supply-chain',
    // Read every finding before applying the exit policy, including partial reports.
    '--blocking',
    'none',
  ];
}

/** Reject a partial or misdirected report even when the scanner itself exited successfully. */
export function validateReport(report, paths, base) {
  if (!report.ok || report.error)
    throw new Error(report.error?.message ?? 'React Doctor failed');
  if (
    report.schemaVersion !== 3 ||
    report.version !== manifest.devDependencies['react-doctor']
  ) {
    throw new Error(
      'Review the React Doctor version and report format before upgrading.'
    );
  }
  if (
    base
      ? report.mode !== 'baseline' || report.diff?.baseBranch !== base
      : report.mode !== 'full'
  ) {
    throw new Error('Unexpected scan scope or comparison base.');
  }
  if (report.skippedProjects?.length) {
    const skipped = report.skippedProjects.map(
      ({ directory, reason }) => relative(root, directory) + ' (' + reason + ')'
    );
    throw new Error('React Doctor skipped workspaces: ' + skipped.join(', '));
  }
  if (
    base &&
    (report.baselineDegraded ||
      !report.baseline?.baseRef ||
      report.baseline.newCount !== report.summary.totalDiagnosticCount)
  ) {
    throw new Error(
      'Missing or inconsistent React Doctor comparison baseline.'
    );
  }
  const remaining = new Set(paths);
  for (const project of report.projects) {
    const name = relative(root, project.directory).replaceAll('\\', '/');
    if (!remaining.delete(name))
      throw new Error(`Unexpected or repeated workspace: ${name}`);
    if (project.analyzedFiles.length !== project.analyzedFileCount) {
      throw new Error('Inconsistent analyzed files: ' + name);
    }
    if (project.complete !== true || project.skippedChecks.length) {
      throw new Error(
        `Incomplete scan: ${name} ${project.skippedChecks.join(', ')}`
      );
    }
  }
  if (!base && remaining.size)
    throw new Error(`Missing workspaces: ${[...remaining].join(', ')}`);
  // The text report uses individual projects. The JSON report also exposes a flat list.
  const findings = report.projects.flatMap((project) => project.diagnostics);
  const { totalDiagnosticCount, errorCount, warningCount } = report.summary;
  if (
    findings.length !== totalDiagnosticCount ||
    report.diagnostics.length !== totalDiagnosticCount ||
    findings.some(
      (item, index) =>
        item.id !== report.diagnostics[index].id ||
        item.severity !== report.diagnostics[index].severity
    ) ||
    errorCount !== findings.filter((d) => d.severity === 'error').length ||
    warningCount !== findings.filter((d) => d.severity === 'warning').length ||
    errorCount + warningCount !== totalDiagnosticCount
  ) {
    throw new Error('Inconsistent React Doctor totals.');
  }
}

// Reviewed on PR #12. Only the NOLOGIN writer of the matching schema
// has these policies. See docs/development/react-doctor.md for the checks.
const reviewedPolicies = new Map([
  [
    'drizzle/0008_separate_website_projects.sql',
    [
      54,
      21,
      'f592f10b2dc0088e9c29d7a79fd753982d7742dd461953bddd78d58bd83fda45',
    ],
  ],
  [
    'drizzle/0010_separate_vault_and_blog.sql',
    [
      312,
      23,
      'fbd49141954aaf394df8ae04a17530e8070c25c71ffeda85b2b6ed9c65b123c9',
    ],
  ],
  [
    'drizzle/0012_website_career_and_mascots.sql',
    [
      46,
      23,
      '4d930e3890fb5bff8324cc9db2c663eb8c3999f63885bf8d68911b405e5464aa',
    ],
  ],
  [
    'drizzle/0013_website_home_texts.sql',
    [
      38,
      21,
      'd5680918990a5dfc53958f73153a0cf5ab27ce14d8ab24256044bb77602b3b91',
    ],
  ],
]);

/** Classify exact findings after validation, without mutating either diagnostic list. */
export function reviewedErrors(report, read = readFileSync) {
  const reviewed = new Set();
  const remaining = new Map(reviewedPolicies);
  if (report.version !== '0.9.23') return reviewed;
  for (const project of report.projects) {
    if (relative(root, project.directory) !== 'apps/dashboard') continue;
    for (const issue of project.diagnostics) {
      const location = remaining.get(issue.filePath);
      if (
        !location ||
        issue.severity !== 'error' ||
        issue.plugin !== 'react-doctor' ||
        issue.rule !== 'supabase-rls-policy-risk'
      )
        continue;
      const [line, column, expected] = location;
      if (issue.line !== line || issue.column !== column) continue;
      const sql = read(join(project.directory, issue.filePath));
      if (createHash('sha256').update(sql).digest('hex') !== expected) continue;
      remaining.delete(issue.filePath);
      reviewed.add(issue);
    }
  }
  return reviewed;
}

/** Show relative workspace paths and keep all raw diagnostic data available via --json. */
function printReport(report, reviewed) {
  for (const project of report.projects) {
    const name = relative(root, project.directory);
    console.log(
      `\n${name} · ${project.analyzedFileCount} files · ${project.diagnostics.length} findings`
    );
    for (const issue of project.diagnostics) {
      console.log(
        `  ${issue.severity} ${name}/${issue.filePath}:${issue.line} ${issue.plugin}/${issue.rule} — ${issue.rule === 'todo' ? issue.help : issue.message}${reviewed.has(issue) ? ' [reviewed in PR #12]' : ''}`
      );
    }
  }
  const { errorCount, warningCount } = report.summary;
  console.log(
    `\nReact Doctor ${report.version} · ${report.projects.length} workspaces · ${errorCount} errors · ${warningCount} warnings`
  );
}

/** Run the pinned CLI from the repository root and fail on errors or missing coverage. */
function run() {
  const { values } = parseArgs({
    options: {
      changed: { type: 'boolean' },
      base: { type: 'string' },
      json: { type: 'boolean' },
    },
  });
  if (!values.changed && values.base)
    throw new Error('Use doctor:changed with --base.');
  const base = values.changed ? (values.base ?? 'origin/dev') : undefined;
  if (base === '') throw new Error('A comparison base is required.');
  const paths = workspacePaths();
  if (!paths.length) throw new Error('No Bun workspaces found.');
  const result = spawnSync(
    process.execPath,
    [
      join(root, 'node_modules/react-doctor/bin/react-doctor.js'),
      ...scanOptions(paths, base),
    ],
    {
      cwd: root,
      env: { ...process.env, REACT_DOCTOR_NO_TELEMETRY: '1' },
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit'],
    }
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `React Doctor exited with ${result.status ?? result.signal}`
    );
  const report = JSON.parse(result.stdout);
  validateReport(report, paths, base);
  const reviewed = reviewedErrors(report);
  const blocking = report.summary.errorCount - reviewed.size;
  if (values.json) process.stdout.write(result.stdout);
  else printReport(report, reviewed);
  if (reviewed.size) {
    console.error(
      `${reviewed.size} reviewed migration findings · ${blocking} blocking errors`
    );
  }
  if (blocking > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === filename) run();
