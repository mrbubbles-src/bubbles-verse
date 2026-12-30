# Activating Vault knowledge

This is an opt-in service. The public website and current Dashboard editor keep their original connections and publication rights. An agent's public proposal can reach those tables only through the [owner review](knowledge-inbox.md). The [fixed-sample pilot](vault-agents.md) has its own identity and storage.

## Before provisioning

1. From `apps/dashboard` run `bun run db:test` and `bun run db:test:codex` with PostgreSQL 17 tools and the Codex CLI. Build `apps/the-coding-vault` and run `bun run db:test:reader` in the Dashboard. These use disposable databases.
2. Follow the [Dashboard migration procedure](database-migrations.md) on an isolated copy first. Check backups and recovery, histories, effective grants, Auth hooks, counts and existing public URLs. Rehearse with synthetic records only. Leave both new database URLs unset during migration.
3. If an earlier pilot already contains internal revisions, account for the table rewrite and extra storage when [migration 0030](../../drizzle/0030_vault_search_terms.sql) adds generated search terms. The public editorial tables retain their existing columns.
4. Check the [reader login](../../../the-coding-vault/README.md#read-dashboard-publications) for the actual environment. Confirm that neither reader nor writer, Supabase API roles or unrelated logins can read knowledge tables or execute knowledge routines. Check server logs, traces and proxy configuration for request bodies, SQL parameters, cookies and authorization headers before allowing sensitive content.

## Local publication test

Build `apps/the-coding-vault` first. In `apps/dashboard` run `bun run db:test:stack` with Bun, Node.js and the PostgreSQL 17 tools available. Use a disposable checkout without real environment files. This command replaces the local Dashboard `.next` output. Rebuild normally before using that output for another purpose.

Install OpenSSL for the temporary loopback certificate. The fixture starts a local HTTPS signing-key service and verifies OAuth with simulated users. The [fixture](../../scripts/test-database/dashboard-fixture.mjs) builds the Dashboard against a loopback Supabase Auth stand-in, then runs both compiled Next.js apps with separate logins on disposable PostgreSQL. The [test](../../scripts/test-database/knowledge-stack.mjs) exercises browser session endpoints, MCP and HTTP grants, live downgrade, private review, separate public submission, owner approval and revocation. It checks both languages, HTML, streamed data, metadata, cards, API and sitemap before and after approval. The test covers local HTTP behavior. It cannot verify the hosted OAuth flow, deployed runtime or real database grants.

## Configure one environment

Use two new, independent logins with no inherited or direct application privileges. The example grants are for **development** on PostgreSQL 17. Provision credentials securely outside this SQL. Check that the database or pooler preserves the intended login as `session_user` and keeps each transaction on one connection.

```sql
create role vault_local_session login noinherit;
create role vault_local_agent login noinherit;
grant bv_vault_dev_knowledge_reader, bv_vault_dev_knowledge_manager,
      bv_vault_dev_knowledge_contributor
  to vault_local_session with inherit false, set true;
grant bv_vault_dev_knowledge_agent
  to vault_local_agent with inherit false, set true;
```

Have the intended Dashboard owner sign in through GitHub. Verify the Auth UUID and numeric GitHub provider ID independently. In a trusted maintenance transaction, bind those two values as `owner_uuid` and `provider_id` in psql. The following development example requires an active verified session with Dashboard ownership. Check for **exactly one** inserted row before committing. Roll back on a mismatch. Never overwrite an existing owner to fix a login problem.

```sql
insert into coding_vault_dev.knowledge_owner ("authUserId", "githubProviderId")
select distinct s.user_id, b.github_provider_id
from auth.sessions s
cross join lateral private.dashboard_bound_login(s.user_id, s.id) b
where s.user_id = :'owner_uuid'::uuid
  and b.github_provider_id = :'provider_id'
  and b.user_role = 'owner';
```

Set `NEXT_PUBLIC_APP_URL` to the actual Dashboard origin. Supply `VAULT_KNOWLEDGE_DATABASE_URL` to the Dashboard server with the session login. Supply `VAULT_AGENT_DATABASE_URL` separately with the agent login when ready for clients. Keep both out of public variables, the reader and preview environments. Production uses its own logins, `prod` roles, `coding_vault_prod` owner and HTTPS origin.

## Verify the logins

Before enabling traffic or after changing grants, run the [read-only check](../../scripts/knowledge-access/check.mts) from `apps/dashboard` over the same connection path as the application. Provide the dedicated URL securely to the process. Use `VAULT_KNOWLEDGE_DATABASE_URL` for `session` and `VAULT_AGENT_DATABASE_URL` for `agent`. Each URL requires a PostgreSQL host and username. The checker ignores `DATABASE_URL`.

```sh
bun --no-env-file run db:check:knowledge dev session
bun --no-env-file run db:check:knowledge dev agent
```

Use `prod` only with the intended production credentials. The check runs a read-only transaction on PostgreSQL 17 and inspects system catalogs. It exercises each role switch, checks [effective grants](../../scripts/knowledge-access/grants.ts), routine signatures, definer settings, [row security, policy assignments and separation from public roles](../../scripts/knowledge-access/boundaries.ts). A nonzero exit means the login or the check needs investigation. It does not examine content, validate policy expressions, inspect every unrelated database principal or replace the migration and functional checks.

The [runtime login check](../../lib/vault/knowledge/access/login.ts) also rejects administrative and cross-environment privileges and direct table or column rights for logins and function-only roles on each transaction.

## Check the first connection

1. Use the signed-in, same-origin [session commands](knowledge-spaces.md#dashboard-commands) to create a disposable space and a project. Verify that an unrelated account cannot discover either. A separate Vault-only invitation flow is outside this setup.
2. Issue an `mcp` credential for the space with `read` and `suggest` only. Configure the [local client](knowledge-api.md#local-codex) through its secret store. Use a separate credential for HTTP API checks. Never pass a browser cookie to the agent.
3. Submit an example. Check the [inbox](knowledge-inbox.md), approve the exact version and retrieve a section. Enable direct release for that connection and space. Confirm a new release, turn it off, then verify both a creation and an update wait for review with the same token. Revoke the connection and verify access stops.
4. In development only, test a separately written public proposal with an owner connection. Inspect the complete article, byline, metadata and path. Before approval the website, search, social cards and sitemap must be unchanged. Confirm that a later edit requires a fresh review. Keep real project data out of this check.

## Stop access

For one client revoke its credential. For one person revoke the relevant membership. To stop [OAuth](knowledge-oauth.md) alone, remove its server settings and revoke its connections. To stop the service, block the new routes, disable the two dedicated logins, drain their sessions and remove the two server settings. Verify closed endpoints and unchanged website reads. Keep history and immutable versions for investigation. Use existing editorial controls to withdraw a previously approved public article when needed. Stopping private access does not withdraw public material or erase copies already sent to a client.

## Recover from a backup

A restored database can pass every role check while granting access that was revoked after the backup. A snapshot can also reintroduce a withdrawn publication. Its own event history ends at the recovery point.

1. Keep the recovered copy isolated from the website, Dashboard, agent endpoints, background jobs and external clients. Identify the recovery point and compare the [migration history](database-migrations.md), access roles, owner binding and authentication configuration with the intended environment.
2. Use a trusted record of decisions after that point. Reconcile disabled accounts and sessions, membership changes, token restrictions and revocations, OAuth grants, direct release settings, editorial decisions and withdrawals. If the record is incomplete, keep affected content and accounts offline. Revoke uncertain credentials and reauthorize the intended users before reconnecting.
3. Check both dedicated logins. Exercise allowed and denied reads with disposable identities, confirm that pending work stayed private, and verify public search, metadata and caches before routing traffic to the copy. Never put real keys in a test script.

From `apps/dashboard` run `bun run db:test:recovery` with PostgreSQL 17 `initdb`, `pg_ctl`, `pg_dump` and `pg_restore` available. The [rehearsal](../../scripts/test-database/knowledge-recovery.mjs) uses a synthetic logical backup and restores it in a single transaction into a new database in the same disposable cluster. It checks both logins, the private and public proposal queues, a key revoked before the snapshot and three changes made afterwards. The test replays those changes and verifies that the restored state matches the original access decisions.

The test shares cluster roles between the two databases. It cannot verify a provider's backups, role recreation on another server, point-in-time recovery, external identity state, storage objects or deployed caches. Rehearse those separately before live use.
