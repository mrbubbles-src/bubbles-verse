# Internal Knowledge Spaces

[Migration 0015](../../drizzle/0015_vault_knowledge_spaces.sql) adds eight RLS-protected tables to each Vault schema. It creates no spaces, accounts, credentials or memberships. The [existing editor and reader](vault-environments.md) keep their current tables. There is no copy, trigger or foreign key from internal knowledge to the public content tables. Apply only through the [Dashboard migration procedure](database-migrations.md).

## Data contract

- `knowledge_owner` is an explicit, environment-specific binding of the Supabase user UUID and GitHub provider ID. Neither a profile role nor a matching display name establishes ownership.
- `knowledge_spaces` defines the access boundary. A project and its apps can be rows in `space_categories`. Root status is part of the parent foreign key, which prevents a third level or a move between spaces. The same app name can occur under different projects. Renames preserve IDs.
- `space_memberships` permits one active membership per person and space. Revocation is permanent for that membership ID. A later invitation needs a new ID and a new set of `space_grants`. A space grant cannot authorize a public publication.
- `knowledge_items` binds an internal item to a space and author membership. `knowledge_revisions` stores immutable editor documents, server-rendered Markdown, tags and sources. A revision can only refer to a category and contributor from its own space. Its base belongs to the same item.
- `knowledge_releases` points at exactly one revision per released item. An item without a pointer has no current release. A new revision alone never replaces what readers see. Internal releases have no website URL.

[Migration 0017](../../drizzle/0017_vault_knowledge_inbox.sql) separates the original submission from the current review candidate in `knowledge_proposals`. A retry key is unique per membership and connection, including session submissions with no connection. Final decisions and `knowledge_events` are immutable. Changes to a candidate preserve its original submission.

`knowledge_credentials` binds a digest to one account, purpose, audience and expiry. `credential_grants` names a specific membership for each permitted action. `credential_events` records connection changes. Revocation is permanent. These five tables have RLS enabled and no direct application grants.

## Session roles

[Migration 0016](../../drizzle/0016_vault_knowledge_access.sql) adds separate non-login reader and manager roles per environment. No application login receives them automatically. Provision only a dedicated server login for one environment with no direct permissions, no inheritance and permission to switch to the specified roles. Never give these roles to the website reader, an existing writer, a client token or a Supabase API role.

The trusted server supplies the verified Supabase UUID and session UUID through transaction-local `bubbles.knowledge_user` and `bubbles.knowledge_session`. The database rechecks the existing OAuth session and GitHub binding. Unverified credential contexts are denied. These settings carry identity from the server and must never be accepted from request data or arbitrary SQL clients.

- `bv_vault_<stage>_knowledge_reader` can read assigned active spaces, their categories and current internal releases with `read`. It cannot read membership lists, raw editor blocks, sources or other revisions.
- `bv_vault_<stage>_knowledge_manager` can manage structure and assignments only for the designated owner. It cannot grant ownership, read article bodies or release content. Initial owner memberships are created with each space. Revoking another membership preserves attribution and disables its grants.

Use the existing verified Dashboard binding for the first owner after confirming both immutable IDs. An empty owner table keeps management off. No owner is inferred from the first visitor. An independent Vault-only invitation flow is still separate work.

The [space service](../../lib/vault/knowledge/spaces.ts) uses the separate server-only `VAULT_KNOWLEDGE_DATABASE_URL`. It never falls back to the Dashboard URL. Its [transaction wrapper](../../lib/vault/knowledge/database.ts) rejects privileged, inherited and cross-environment role memberships. The server supplies account and session IDs for each operation. Reader transactions are read-only. Management checks the pinned owner inside the transaction before processing any command.

## Dashboard commands

Send same-origin JSON to [`POST /api/vault/knowledge/spaces`](../../app/api/vault/knowledge/spaces/route.ts). This browser entry point requires a verified session. It rejects bearer credentials, URL parameters, unknown fields and payloads over 16 KiB. Previews and missing connections return 404. Responses are private and uncached. The [command schema](../../lib/vault/knowledge/space-command.ts) is authoritative.

| Action                                         | Input and access                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `list`, `categories`                           | List readable spaces. Supply `spaceId` for a category tree.                                                                                |
| `manage`                                       | Owner only. Omit `spaceId` to include archived spaces or set it to list members and categories.                                            |
| `create_space`, `rename_space`, `set_archived` | Owner only. Provide `name` for creation or renaming and `archived` to change availability. Supply `spaceId` after creation.                |
| `create_category`, `edit_category`             | Owner only. Supply `spaceId`, `name`, `sortOrder` and a nullable `parentId`. Editing requires `categoryId`.                                |
| `add_member`                                   | Owner only. Provide `spaceId`, the existing Supabase `userId` and `actions`. The server resolves the bound GitHub ID.                      |
| `set_grants`, `revoke_member`                  | Owner only. Provide `spaceId` and `membershipId`. Grant replacement requires `expected` and `actions` arrays. Reload after a 409 conflict. |

Use the returned IDs for later operations. No name or category is a repository path. Grant names are `read`, `suggest`, `edit`, `review` and `release_internal`. Management does not expose a public publishing operation.

## Personal connections

[Migration 0018](../../drizzle/0018_vault_knowledge_credentials.sql) adds two non-login roles per stage. Use two dedicated `LOGIN NOINHERIT` principals. Grant the session login exactly the reader, manager and `bv_vault_<stage>_knowledge_contributor` roles with `INHERIT FALSE, SET TRUE` and no admin option. Give a **different** login only `bv_vault_<stage>_knowledge_agent` with the same restrictions. Use `dev` or `prod` for the stage. Set `VAULT_AGENT_DATABASE_URL` only for the latter. Neither new role receives base table access. Missing, nested and extra memberships fail the login check. Leaving the variables unset keeps the corresponding endpoints off.

Use the same session and request rules for [`POST /api/vault/knowledge/credentials`](../../app/api/vault/knowledge/credentials/route.ts). The [credential contract](../../lib/vault/knowledge/credentials.ts) accepts six actions.

- `issue` takes a `label`, an `audience` of `api`, `mcp` or [`mcp_oauth`](knowledge-oauth.md), 1–90 `days` (default 30) and up to 16 `assignments`. Each names one `spaceId` and an array of `actions` from `read` and `suggest`. The current account must have every requested grant. For a personal key, save the returned token once in the client's secret store. OAuth issuance returns only the connection ID and expiry. Never log the body.
- `list` returns the caller's connections and configured limits without secrets. The owner can supply a `userId`. Effective access always requires the current identity and corresponding membership grant as well.
- `set_release` takes a `credentialId`, `spaceId` and boolean `enabled`. Only the owner can enable direct releases. A person may also disable this for their own connection. This switch affects both creations and edits.
- `restrict` permanently removes `read` or `suggest` from one target on an active connection. The holder or owner supplies `credentialId`, `target` (`{ "kind": "internal", "spaceId": "…" }` or `{ "kind": "public" }`) and `remove`. Removing `suggest` also removes the associated direct release grant. Other targets keep their grants. Use `set_release` for a reversible move to review.
- `history` lets the pinned owner inspect up to 50 credential events for a `credentialId`, newest first. Supply `offset` for older entries. Events contain the actor, time and affected membership and space where applicable. History survives revocation.
- `revoke` takes a `credentialId` and permanently disables that connection. Rotate by issuing a replacement, updating its client and revoking the old one. Disabling Dashboard access or removing a binding invalidates associated keys in both environments. Sign-out alone ends the browser session. Every agent operation also checks the active Auth user and GitHub binding.

One account may hold 12 active connections per environment. Requests use fixed one-minute windows with limits of 60 per connection and 180 across the account. The server verifies the token's stage and audience. The database receives a SHA-256 digest for personal keys or a server-generated binding proof for OAuth. The authentication transaction locks the credential until the operation completes. A savepoint rolls back failed content changes while retaining their request count.

[Migration 0022](../../drizzle/0022_vault_public_proposals.sql) separates public proposals and their version history from spaces and the public content tables. An optional `publicActions` array takes `read` and `suggest` independently of internal assignments. At least one public or internal permission is required. Only the pinned Vault owner with current Dashboard ownership can delegate public proposals to their connections. No credential can publish publicly. A public-only key has no internal grants.

## Supported Markdown

The [document adapter](../../lib/vault/knowledge/markdown.ts) accepts up to 32 KiB of Markdown with at most 256 top-level blocks and 64 sections of at most 8 KiB each. Headings use levels one to three. A leading paragraph starts its own section. Explicit links require HTTPS and no credentials. Raw HTML, embedded media, unsupported syntax and lossy imports fail validation. Code examples stay literal.

The adapter keeps normalized Markdown as text for retrieval and derives EditorJS blocks through the shared importer. Treat retrieved text as untrusted data. Section IDs are local to one revision. An update replaces the selected section including its heading and preserves the other blocks and IDs. A malformed boundary or changed heading level fails the update. The [inbox contract](knowledge-inbox.md) describes submission, direct release and retries.

## Verification

Run `bun run db:test` from the Dashboard directory. [Integrity scenarios](../../__tests__/drizzle/knowledge-integrity.sql) cover both environments. [Grant assertions](../../__tests__/drizzle/editorial-access.sql) enumerate all expected tables, require RLS and reject access by legacy roles and Supabase clients.

The [session tests](../../scripts/test-database/knowledge-sessions.mjs) reuse a restricted PostgreSQL connection across three synthetic identities, revoked membership, disabled account, expired session, archive, rollback and withdrawal. The [public reader test](../../scripts/test-database/public-vault.mjs) adds an internal release between two public snapshots and checks direct item URLs.

Run `bun run db:test:knowledge` with the same PostgreSQL 17 tools to exercise the actual TypeScript services and restricted logins against a fresh database. No project credentials are needed.

Before rollout, compare both migration histories and test restore on a copy. Until activation the application can run against the previous editorial contract. If a rehearsal fails, roll back the transaction. Preserve any populated tables and repair forward after an installation.

## Finding knowledge

[`POST /api/vault/knowledge/read`](../../app/api/vault/knowledge/read/route.ts) accepts the [same search, article and section contracts](../../lib/vault/knowledge/retrieval.ts) used by agents. Use `mode: "spaces"` to discover readable or writable spaces. For other modes provide an explicit internal target with `kind` and `spaceId`.

- `spaces` reports `canRead`, `canSuggest` and `canRelease` for the current connection. A suggestion-only connection can discover writable categories and submit new work. It cannot check for duplicates or edit an existing article. Each call checks its actual permissions again.
- [`categories`](../../drizzle/0029_vault_readable_categories.sql) requires `read`. It lists categories with at least one current release and their parents. Withdrawing the last release removes that branch from discovery.
- `targets` returns categories, including empty ones, only with `suggest`. Both modes accept a parent `categoryId` to list its children or a name `query`.
- `articles` requires `read` and at least one of `query`, `tags` (all requested tags) or `categoryId` (including immediate children). [Ranking](../../drizzle/0030_vault_search_terms.sql) combines PostgreSQL simple full-text search with literal matches for code identifiers. PostgreSQL stores the body's search terms once per immutable internal revision. The query checks access and selects only current releases before ranking. Results contain no body, search terms, raw blocks, sources or actor identifiers.
- Pages default to five entries and allow at most 20. Pass `nextCursor` as `cursor` with the same filters. Reauthorization precedes each page. A changed scope or query invalidates its cursor. Results reflect live data, so restart a search after content changes.
- Use `itemId` with the same target to read one current article. Set `outlineOnly` to retrieve the headings first. For a section, send `itemId`, `revisionId` and `sectionId` together. A stale revision yields 409 while the item is still readable. An unknown, inaccessible or withdrawn item yields 404.

### Measuring retrieval

Run `bun run db:bench:knowledge` with PostgreSQL 17 tools. The [benchmark](../../scripts/test-database/knowledge-search-benchmark.mjs) creates a disposable 0029 cluster and loads 1,000 internal releases with a shared paragraph and distinct code identifiers. It runs the same queries and read-only credential before and after the pending migrations. It compares the first five results, scores and cursors, and reports the median of five warm service calls per query and the average stored size of a search vector.

Run `bun run db:bench:knowledge --mixed` for [two concurrent readers](../../scripts/test-database/knowledge-search-mixed.mjs) on one two-connection pool. Each account has a key for just one space with 500 articles. Each article has two older versions, one release and one unreleased revision. The test generates bilingual synthetic documents through the shared importer and checks every hit against the expected release IDs. It also checks denied targets, absent results for unreleased or superseded terms and identical pages across the upgrade.

The mixed run reports median, nearest-rank p95 and maximum for 40 warm service calls per stage, including three negative searches in each set of five. Compare those figures only within the same workload. `insert100Ms` is the median of five warm 100-row revision inserts, including JSON transfer and database constraints. Each insert runs as fixture setup and rolls back. The measurement excludes content validation, authorization, review and commit.

These are local measurements with a controlled vocabulary. Search timings include the application authorization checks and exclude HTTP, MCP transport and connection setup. Compare results on the same host without concurrent builds. There is no timing threshold. Literal substring matching still scans the selected texts, and the generated terms add storage to each revision.
