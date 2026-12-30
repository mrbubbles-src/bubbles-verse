# Internal Knowledge Spaces

[Migration 0015](../../drizzle/0015_vault_knowledge_spaces.sql) adds eight RLS-protected tables to each Vault schema. It creates no spaces, accounts, credentials or memberships. The [existing editor and reader](vault-environments.md) keep their current tables. There is no copy, trigger or foreign key from internal knowledge to the public content tables. Apply only through the [Dashboard migration procedure](database-migrations.md).

## Data contract

- `knowledge_owner` is an explicit, environment-specific binding of the Supabase user UUID and GitHub provider ID. Neither a profile role nor a matching display name establishes ownership.
- `knowledge_spaces` defines the access boundary. A project and its apps can be rows in `space_categories`. Root status is part of the parent foreign key, which prevents a third level or a move between spaces. The same app name can occur under different projects. Renames preserve IDs.
- `space_memberships` permits one active membership per person and space. Revocation is permanent for that membership ID. A later invitation needs a new ID and a new set of `space_grants`. A space grant cannot authorize a public publication.
- `knowledge_items` binds an internal item to a space and author membership. `knowledge_revisions` stores immutable editor documents, server-rendered Markdown, tags and sources. A revision can only refer to a category and contributor from its own space. Its base belongs to the same item.
- `knowledge_releases` points at exactly one revision per released item. An item without a pointer has no current release. A new revision alone never replaces what readers see. Internal releases have no website URL.

## Verification

Run `bun run db:test` from the Dashboard directory. [Integrity scenarios](../../__tests__/drizzle/knowledge-integrity.sql) cover both environments. [Grant assertions](../../__tests__/drizzle/editorial-access.sql) enumerate all expected tables, require RLS and reject access by legacy roles and Supabase clients.

Before rollout, compare both migration histories and test restore on a copy. Until activation the application can run against the previous editorial contract. If a rehearsal fails, roll back the transaction. Preserve any populated tables and repair forward after an installation.
