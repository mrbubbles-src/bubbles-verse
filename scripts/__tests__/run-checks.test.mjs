import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkLimits, readCapacity } from '../run-checks.mjs';

const GiB = 1024 ** 3;

test('both CPU and available memory must meet each threshold', () => {
  for (const [cpus, bytes, tasks, workers, builds] of [
    [2, 32 * GiB, 1, 1, 1],
    [24, 4 * GiB - 1, 1, 1, 1],
    [4, 4 * GiB, 2, 2, 1],
    [7, 16 * GiB, 2, 2, 1],
    [16, 8 * GiB - 1, 2, 2, 1],
    [8, 8 * GiB, 4, 2, 2],
    [64, 128 * GiB, 4, 2, 2],
  ]) {
    const capacity = { cpus, bytes };
    assert.deepEqual(checkLimits('test', capacity, {}), {
      TURBO_CONCURRENCY: String(tasks),
      VITEST_MAX_WORKERS: String(workers),
    });
    for (const task of ['lint', 'typecheck', 'build']) {
      assert.deepEqual(checkLimits(task, capacity, {}), {
        TURBO_CONCURRENCY: String(task === 'build' ? builds : tasks),
      });
    }
  }
});

test('missing, invalid or failing resource queries fall back to serial checks', () => {
  const unavailable = () => {
    throw new Error('unavailable');
  };
  for (const capacity of [
    readCapacity(unavailable, () => 32 * GiB),
    readCapacity(() => 32, unavailable),
    { cpus: 0, bytes: 32 * GiB },
    { cpus: 12, bytes: 0 },
    { cpus: 12, bytes: Number.NaN },
    { cpus: Infinity, bytes: 16 * GiB },
    {},
  ]) {
    assert.deepEqual(checkLimits('test', capacity, {}), {
      TURBO_CONCURRENCY: '1',
      VITEST_MAX_WORKERS: '1',
    });
  }
});

test('respect explicit Turbo settings and keep smaller Vitest limits', () => {
  const large = readCapacity(
    () => 16,
    () => 16 * GiB
  );
  const env = Object.freeze({
    TURBO_CONCURRENCY: '25%',
    VITEST_MAX_WORKERS: '1',
  });
  assert.deepEqual(checkLimits('test', large, env), env);
  const high = { VITEST_MAX_WORKERS: '9' };
  assert.equal(checkLimits('test', large, high).VITEST_MAX_WORKERS, '2');
  assert.equal(
    checkLimits('test', { cpus: 2, bytes: GiB }, high).VITEST_MAX_WORKERS,
    '1'
  );
});

function runChecks(...args) {
  return spawnSync(process.execPath, ['scripts/run-checks.mjs', ...args], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: { ...process.env, TURBO_TELEMETRY_DISABLED: '1' },
    encoding: 'utf8',
    timeout: 30000,
  });
}

test('the installed Turbo CLI keeps filters, flags and test arguments', () => {
  const run = runChecks(
    'test',
    '--filter=@bubbles/ui',
    '--only',
    '--concurrency=1',
    '--dry=json',
    '--',
    '--run'
  );
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(
    JSON.parse(run.stdout).tasks.map((t) => [t.taskId, t.cliArguments]),
    [['@bubbles/ui#test', ['--run']]]
  );
});

test('invalid Turbo flags still fail the command', () => {
  const run = runChecks('typecheck', '--concurrency=0', '--dry=json');
  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stderr, /concurrency/);
});
