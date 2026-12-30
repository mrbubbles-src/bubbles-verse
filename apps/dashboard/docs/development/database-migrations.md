# Dashboard migration history

Run `bun run db:check` from `apps/dashboard` before and after maintenance. It uses `DATABASE_URL` in a read-only transaction. For a hosted database, provide the downloaded CA certificate via `bun run db:check --ca-file /path/to/ca.crt` when required. Never disable certificate validation.

- Exit 0 means the Dashboard journal matches the local files, exit 2 means there are pending changes, and exit 1 requires investigation. This is a history check. Review actual schema drift and application permissions separately.
- [Drizzle Kit](../../drizzle.config.ts) uses `drizzle.__dashboard_migrations`. The original `__drizzle_migrations` contains both Dashboard and Bubblophy records. Leave it intact. Do not select the shared journal or run a generic push/reset alias.
- The initial hosted database already had 0000–0002 in the mixed journal. The 0003 indexes and the surviving 0004 policies were verified against a clean installation. Supabase recorded the SQL for 0005–0010 separately. 0011 is the first entry in its dedicated journal. A table comment identifies this audited installation. The checker verifies a digest of 0000–0010. Fresh databases use the full sequence from 0000 and require the Supabase Auth schema and roles.

## Local contract tests

Run `bun run db:test` from `apps/dashboard` as a regular user with PostgreSQL 17's `initdb` and `pg_ctl` on your path. The [test runner](../../scripts/test-database/scenarios.mjs) creates a disposable cluster on loopback with a random password, applies the full Drizzle journal, runs each SQL file under `__tests__/drizzle` in a rolled-back transaction and shuts down the cluster. It never uses `DATABASE_URL`.

The [upgrade rehearsal](../../scripts/test-database/knowledge-upgrade.mjs) starts a separate cluster at 0014 with synthetic published posts, drafts, editor state, categories, tags and author profiles. It forces the last pending journal write to fail, checks rollback, retries the upgrade and runs it a second time. It compares all seeded editorial rows and verifies the reader and writer roles at each stage. The rehearsal covers a transactional failure on a fresh journal. Test backups and recovery for the target installation separately.

The [Auth fixture](../../scripts/test-database/supabase.sql) reproduces the tables and functions used by the migrations and the original installation's default grants in `public`. The [test owner](../../scripts/test-database/owner.sql) exercises the real GitHub binding function. Verify hosted grants, active authentication hooks and real connection roles separately. A new Supabase project can have different default grants.

## Change procedure

1. Review the intended project, both histories, consumers, real grants, data counts and backups. Compare with a fresh installation. An absent journal on a populated database is a stop condition.
2. Generate a new migration and inspect the SQL. Preserve previous SQL bytes, timestamps and snapshots. Include policy, role and application checks. Test the change and recovery in a transaction that rolls back.
3. Apply each change once. For the Supabase migration path, verify the expected previous journal row and insert the exact new Drizzle file hash and timestamp in the dedicated journal in the same transaction. Use `readMigrationFiles` from the installed Drizzle ORM. A normal Drizzle migration records its own row. Never run both paths for the same change.
4. Repeat the history check and the applicable [SQL checks](../../__tests__/drizzle). Test the authenticated and guest paths. Verify that no other environment received data.

## Access and recovery

[0011](../../drizzle/0011_restrict_dashboard_api.sql) keeps client reads scoped to active modules, published author cards and their links. Full profiles require a bound Dashboard session for the profile holder or owner. Invitations are visible only to a bound owner. Server actions perform all changes. The Auth hooks use their dedicated functions. [PostgreSQL RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) does not govern table-wide operations such as TRUNCATE, so the client roles also lose these grants.

Run [grant checks](../../__tests__/drizzle/dashboard-api.sql) and [live session checks](../../__tests__/drizzle/dashboard-session.sql) with a signed-in owner. For recovery, pause writes and examine later dependencies first. Prefer a new targeted corrective migration. Restoring old API grants would reopen broader access. Keep the two journals and audit trail intact and recheck client, owner and Auth hook privileges before resuming.
