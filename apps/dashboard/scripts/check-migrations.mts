import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { readMigrationFiles } from 'drizzle-orm/migrator';
import postgres from 'postgres';

type Recorded = { hash: string; created_at: number | string };
type Local = { hash: string; folderMillis: number };

// 0000–0010 predate the Dashboard-only journal on the original Supabase
// instance. Keep the audited files immutable, including their timestamps.
const baseline = 11;
const legacyDigest =
  'daf0fc301fd15a01fd93c192e42c06b946d32f031cf76382e2b057ab79c2af72';
const adopted =
  'Dashboard only. State through 0010 verified against a clean installation, first recorded change is 0011. Original mixed log preserved.';

export function checkHistory(
  files: Local[],
  rows: Recorded[],
  comment: string | null
) {
  const digest = createHash('sha256')
    .update(
      files
        .slice(0, baseline)
        .map((file) => `${file.folderMillis}:${file.hash}`)
        .join('\n')
    )
    .digest('hex');
  if (
    digest !== legacyDigest ||
    !files[baseline] ||
    files.some(
      (file, i) => file.folderMillis <= (files[i - 1]?.folderMillis ?? 0)
    )
  ) {
    throw new Error('Review the local migration history.');
  }
  if (!rows.length || (comment !== null && comment !== adopted)) {
    throw new Error(
      'Unrecognized journal. Check the target and any recovery work.'
    );
  }
  const offset = comment === adopted ? baseline : 0;
  for (const [i, row] of rows.entries()) {
    const file = files[i + offset];
    if (
      !file ||
      file.folderMillis !== Number(row.created_at) ||
      file.hash !== row.hash
    ) {
      throw new Error(
        'History mismatch. Review the database before migrating.'
      );
    }
  }
  return files.slice(rows.length + offset);
}

async function checkDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing.');
  const files = readMigrationFiles({ migrationsFolder: './drizzle' });
  const {
    values: { 'ca-file': ca },
  } = parseArgs({ options: { 'ca-file': { type: 'string' } } });
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(
    new URL(url).hostname
  );
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 10,
    ssl: local
      ? false
      : {
          rejectUnauthorized: true,
          ...(ca ? { ca: readFileSync(ca, 'utf8') } : {}),
        },
  });
  try {
    const { rows, comment } = await sql.begin(
      'isolation level repeatable read read only',
      async (tx) => {
        const [meta] = await tx<{ comment: string | null }[]>`
        select obj_description('drizzle.__dashboard_migrations'::regclass, 'pg_class') as comment`;
        if (!meta) throw new Error('Missing history table.');
        const rows = await tx<
          Recorded[]
        >`select hash,created_at from drizzle.__dashboard_migrations order by created_at`;
        return { rows, comment: meta.comment };
      }
    );
    const pending = checkHistory(files, rows, comment);
    if (pending.length) {
      process.stderr.write(
        `Review ${pending.length} pending Dashboard migration(s). No changes made.\n`
      );
      process.exitCode = 2;
      return;
    }
    process.stdout.write(
      `Dashboard history verified through ${String(files.length - 1).padStart(4, '0')}. No changes made.\n`
    );
  } finally {
    await sql.end();
  }
}

if (import.meta.main) {
  checkDatabase().catch(() => {
    process.stderr.write(
      'Dashboard history check failed. Verify the target, TLS certificate, journal and local SQL files. No migrations were run.\n'
    );
    process.exitCode = 1;
  });
}
