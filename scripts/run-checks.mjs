import { availableParallelism } from 'node:os';

const GiB = 1024 ** 3;

export function readCapacity(
  cpus = availableParallelism,
  memory = process.availableMemory
) {
  try {
    return { cpus: cpus(), bytes: memory() };
  } catch {
    // Unknown capacity should still let the checks run on a small machine.
    return { cpus: 0, bytes: 0 };
  }
}

export function checkLimits(task, { cpus, bytes }, env) {
  // Each tier requires both the CPU count and the same number of available GiB.
  const capacity =
    Number.isFinite(cpus) && Number.isFinite(bytes)
      ? Math.min(cpus, bytes / GiB)
      : 0;
  const slots = capacity >= 8 ? 4 : capacity >= 4 ? 2 : 1;
  // Next starts its own worker pool per app. Vitest pools multiply across tasks.
  const tasks = task === 'build' ? Math.max(1, slots / 2) : slots;
  const limits = { TURBO_CONCURRENCY: env.TURBO_CONCURRENCY || String(tasks) };

  if (task === 'test') {
    const requested = Number(env.VITEST_MAX_WORKERS);
    limits.VITEST_MAX_WORKERS = slots === 1 || requested === 1 ? '1' : '2';
  }
  return limits;
}

if (import.meta.main) {
  const task = process.argv[2];
  const capacity = readCapacity();
  const limits = checkLimits(task, capacity, process.env);
  Object.assign(process.env, limits);

  // Turbo CLI flags override its environment. Keep stdout clean for --dry=json.
  if (
    process.stderr.isTTY &&
    !process.argv.some(
      (arg) => arg.startsWith('--concurrency') || arg === '--parallel'
    )
  ) {
    const workers = limits.VITEST_MAX_WORKERS;
    const { cpus, bytes } = capacity;
    const detected =
      cpus && bytes
        ? `${cpus} CPUs, ~${(bytes / GiB).toFixed(1)} GiB available`
        : 'Capacity unavailable';
    console.error(
      `[checks] ${detected} · Workspace concurrency ${limits.TURBO_CONCURRENCY}` +
        (workers ? ` · Vitest workers per task ${workers}` : '')
    );
  }

  // Turbo's package entry is its CLI. Keep its argv, signal handling and exit code.
  await import('turbo');
}
