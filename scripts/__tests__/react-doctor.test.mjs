import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  reviewedErrors,
  scanOptions,
  validateReport,
  workspacePaths,
} from '../react-doctor.mjs';

const manifest = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
);

const policies = [
  ['drizzle/0008_separate_website_projects.sql', 54, 21],
  ['drizzle/0010_separate_vault_and_blog.sql', 312, 23],
  ['drizzle/0012_website_career_and_mascots.sql', 46, 23],
  ['drizzle/0013_website_home_texts.sql', 38, 21],
].map(([filePath, line, column]) => ({
  filePath,
  line,
  column,
  severity: 'error',
  plugin: 'react-doctor',
  rule: 'supabase-rls-policy-risk',
  id: filePath,
}));

function policyReport(findings) {
  const report = reportFor(['apps/dashboard']);
  report.diagnostics = [...findings];
  report.projects[0].diagnostics = [...findings];
  report.summary.totalDiagnosticCount = report.summary.errorCount =
    findings.length;
  return report;
}

test('identifies only the four reviewed writer policies while retaining the complete report', () => {
  const report = policyReport(policies);
  const before = structuredClone(report);
  validateReport(report, ['apps/dashboard']);
  assert.deepEqual([...reviewedErrors(report)], policies);
  assert.deepEqual(report, before);
  assert.equal(
    reviewedErrors(report, (path) => readFileSync(path, 'utf8') + '\n').size,
    0
  );
  assert.equal(reviewedErrors({ ...report, version: '0.9.24' }).size, 0);
  report.projects[0].directory = resolve('apps/website');
  assert.equal(reviewedErrors(report).size, 0);
});

test('a new or duplicate finding still blocks alongside reviewed locations', () => {
  const other = [
    { filePath: 'drizzle/0014_another.sql' },
    { line: 55 },
    { column: 20 },
    { plugin: 'another' },
    { rule: 'another' },
    {},
  ].map((change) => ({ ...policies[0], ...change }));
  const report = policyReport([...policies, ...other]);
  const reviewed = reviewedErrors(report);
  assert.equal(report.summary.errorCount - reviewed.size, other.length);
  assert.ok(other.every((issue) => !reviewed.has(issue)));
});

/** A small complete CLI response, with the same project keys as a real local run. */
function reportFor(paths) {
  return {
    version: manifest.devDependencies['react-doctor'],
    schemaVersion: 3,
    ok: true,
    mode: 'full',
    diff: null,
    projects: paths.map((name) => ({
      directory: resolve(name),
      complete: true,
      analyzedFileCount: 0,
      analyzedFiles: [],
      diagnostics: [],
      skippedChecks: [],
    })),
    diagnostics: [],
    summary: { totalDiagnosticCount: 0, errorCount: 0, warningCount: 0 },
  };
}

test('covers applications and packages even without a direct React dependency', () => {
  const paths = workspacePaths();
  for (const name of [
    'apps/dashboard',
    'apps/website',
    'apps/it-counts',
    'apps/teacherbuddy',
    'apps/the-coding-vault',
    'packages/database-access',
    'packages/eslint-config',
    'packages/typescript-config',
    'packages/ui',
  ]) {
    assert.ok(paths.includes(name), name);
  }
  assert.ok(!paths.includes('apps/portfolio_old'));
  assert.equal(new Set(paths).size, paths.length);
  assert.match(manifest.devDependencies['react-doctor'], /^\d+\.\d+\.\d+$/);
});

test('both modes use the pinned local policy and comparison mode includes untracked work', () => {
  const paths = workspacePaths();
  for (const base of [undefined, 'origin/dev']) {
    const flags = scanOptions(paths, base);
    assert.equal(
      flags[flags.indexOf('--scope') + 1],
      base ? 'changed' : 'full'
    );
    assert.equal(flags[flags.indexOf('--project') + 1], paths.join(','));
    for (const flag of [
      '--no-telemetry',
      '--no-score',
      '--no-supply-chain',
      '--no-cache',
      '--no-parallel',
    ])
      assert.ok(flags.includes(flag));
    assert.equal(flags.includes('--include-untracked'), !!base);
    if (base) assert.equal(flags[flags.indexOf('--base') + 1], base);
  }
});

test('rejects missing workspaces, partial analysis, CLI failures and inconsistent totals', () => {
  const paths = ['apps/website', 'packages/ui'];
  const check = (report) => validateReport(report, paths);
  check(reportFor(paths));
  assert.throws(() => check(reportFor(paths.slice(1))), /Missing workspaces/);
  assert.throws(
    () => check(reportFor([paths[0], paths[0]])),
    /repeated workspace/
  );
  for (const change of [{ complete: false }, { skippedChecks: ['lint'] }]) {
    const partial = reportFor(paths);
    Object.assign(partial.projects[0], change);
    assert.throws(() => check(partial), /Incomplete scan/);
  }
  assert.throws(() => check({ ...reportFor(paths), ok: false }), /failed/);
  assert.throws(
    () => check({ ...reportFor(paths), schemaVersion: 2 }),
    /format/
  );
  assert.throws(
    () => check({ ...reportFor(paths), diagnostics: [{ severity: 'error' }] }),
    /totals/
  );
});

test('an empty change set is allowed only for a valid comparison with the requested base', () => {
  const paths = workspacePaths();
  const report = {
    ...reportFor([]),
    mode: 'baseline',
    diff: { baseBranch: 'origin/dev' },
    baseline: { baseRef: 'abc123', newCount: 0 },
  };
  validateReport(report, paths, 'origin/dev');
  for (const change of [
    { baselineDegraded: true },
    { baseline: undefined },
    { baseline: { baseRef: 'abc123', newCount: 5 } },
    {
      skippedProjects: [
        { directory: resolve(paths[0]), reason: 'max-duration' },
      ],
    },
  ]) {
    assert.throws(() =>
      validateReport({ ...report, ...change }, paths, 'origin/dev')
    );
  }
  assert.throws(() => validateReport(report, paths, 'main'), /base/);
  assert.throws(() => validateReport(report, paths), /scope/);
});
test('rejects omitted projects and inconsistent evidence even when the summary is clean', () => {
  const paths = ['apps/website'];
  const check = (report) => validateReport(report, paths);
  const partial = reportFor(paths);
  partial.skippedProjects = [
    { directory: resolve(paths[0]), reason: 'max-duration' },
  ];
  assert.throws(() => check(partial), /skipped/i);
  const files = reportFor(paths);
  files.projects[0].analyzedFileCount = 1;
  assert.throws(() => check(files), /files/i);
  const hidden = reportFor(paths);
  hidden.projects[0].diagnostics = [{ id: 'example', severity: 'warning' }];
  assert.throws(() => check(hidden), /totals/i);
  hidden.diagnostics = [...hidden.projects[0].diagnostics];
  hidden.summary.totalDiagnosticCount = 1;
  assert.throws(() => check(hidden), /totals/i);
  hidden.summary.warningCount = 1;
  check(hidden);
});
