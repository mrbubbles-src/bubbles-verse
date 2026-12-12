import { spawnSync } from 'node:child_process';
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

/** Show relative workspace paths and keep all raw diagnostic data available via --json. */
function printReport(report) {
  for (const project of report.projects) {
    const name = relative(root, project.directory);
    console.log(
      `\n${name} · ${project.analyzedFileCount} files · ${project.diagnostics.length} findings`
    );
    for (const issue of project.diagnostics) {
      console.log(
        `  ${issue.severity} ${name}/${issue.filePath}:${issue.line} ${issue.plugin}/${issue.rule} — ${issue.rule === 'todo' ? issue.help : issue.message}`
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
  if (values.json) process.stdout.write(result.stdout);
  else printReport(report);
  if (report.summary.errorCount > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === filename) run();
