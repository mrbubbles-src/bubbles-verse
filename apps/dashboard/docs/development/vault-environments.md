# Vault and Blog environments

The Dashboard owns the migrations for both apps. The [Vault section](../../app/%5Blang%5D/%28dashboard%29/vault/vault-section.tsx) displays the active environment and streams the page while each route checks the current session. An article can be published in development and still be absent from production. There is no automatic promotion. The Blog has storage and an inactive module, with no editor or public route.

| App          | Local development  | Vercel Production   | Tables                                                                    |
| ------------ | ------------------ | ------------------- | ------------------------------------------------------------------------- |
| Coding Vault | `coding_vault_dev` | `coding_vault_prod` | `content_items`, `content_item_tags`, `vault_entries`, `vault_categories` |
| Blog         | `blog_dev`         | `blog_prod`         | `content_items`, `content_item_tags`                                      |

## Reading and writing

- [Internal knowledge](knowledge-spaces.md) lives in separate tables in each Vault schema. Neither the existing writer nor the public reader gets access to those tables.
- Use [the server environment](../../../../packages/database-access/README.md) to choose one of the [fixed table sets](../../drizzle/db/editorial.ts). Previews, local production builds and unknown environments have no editorial data target.
- Keep Dashboard session and owner/editor checks in front of [Vault transactions](../../lib/vault/database.ts). Each transaction uses a matching `bv_vault_dev_writer` or `bv_vault_prod_writer` role. Writers can reference the registered module. The app and content type are constrained to `vault` / `vault_entry` or `blog` / `blog_post`.
- The [public Vault](../../../the-coding-vault/README.md) uses read-only transactions and the matching reader role. Readers see published Markdown, the associated taxonomy and permitted attribution fields. Editor state, drafts and login identifiers remain inaccessible. Supabase client roles have no direct access to the four schemas.
- Author identities, social links and module registration remain shared in `public`. Only production publications activate [public author cards](author-cards.md). Profile changes can affect both environments.
- New editor uploads use `bubbles-verse/<development|production>/coding-vault/entries`. Existing URLs stay valid. A public Cloudinary URL remains accessible to anyone who has it.

## Article preview links

The preview resolves relative links against the local draft slug or the saved article path. It encodes each segment of an unchanged legacy address just like the public reader, even for articles without a category prefix. New and edited addresses need a complete category and article path. A missing path leaves a visible explanation beside the affected link. Fragments still navigate within the preview.

The preview uses the public Vault in the current language. The default origin matches the app switcher, including local port overrides. Set `NEXT_PUBLIC_CODING_VAULT_APP_URL` (legacy `NEXT_PUBLIC_VAULT_APP_URL`) to pair a different Vault.

## Reader contract

Use the [reader login check](../../../the-coding-vault/README.md#read-dashboard-publications) for the actual application connection. The [isolated scenarios](../../scripts/test-database/reader-access.mjs) in `bun run db:test` exercise restricted logins and reject extra privileges in a disposable cluster.

After building `apps/the-coding-vault`, run `bun run db:test:reader` in the Dashboard with the same PostgreSQL 17 tools as [db:test](database-migrations.md#local-contract-tests). It starts the real build on loopback. A temporary login can switch only to the fixture's production reader role. The production environment flags belong to that process. No hosted database or deployment is involved.

The [test](../../scripts/test-database/public-vault.mjs) compares the empty library, drafts, one published article, an internal release, an unrelated draft edit and withdrawal. It checks both languages, HTML and React Server Component payloads, metadata, cards, categories, discovery documents and disabled legacy writes. Run it against each build when changing the category icon flag.

## Category links and icons

A parent or child slug change and a move use a single writer transaction. The target path is `parent/child/post` or `parent/post` for a direct assignment. The post keeps its last segment, ID, content, timestamps, tags and publication state. Paths longer than 240 characters, invalid paths and collisions, including those with drafts, abort the change. There are no automatic redirects. Duplicating a post in a subcategory uses its current category path and the last segment of the original URL. The draft gets a unique copy suffix. The original keeps its URL.

[Category path writes](../../lib/vault/category-paths.ts) acquire a [table lock](https://www.postgresql.org/docs/17/sql-lock.html) on the selected schema’s categories before looking up paths. Concurrent post writes share that lock. Tree edits take an exclusive writer lock. Public reads continue during edits. The order editor checks complete sibling lists, original parents, positions and edit times before writing.

[Migration 0014](../../drizzle/0014_vault_category_icons.sql) adds an optional `iconKey` on parents only. A [view](https://www.postgresql.org/docs/17/sql-createview.html) exposes the ID, name, slug, order and icon of a parent only while it or an immediate child has a published Vault post. The existing per-environment reader retains its original category table restrictions. No drafts, descriptions or empty branches pass through the view.

1. Rehearse the [migration procedure](database-migrations.md) on an isolated database. Include the [publication and role checks](../../__tests__/drizzle/vault-category-headers.sql) for both schemas and a rollback.
2. After an approved migration and verification, build both apps with `NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED=1`. Before then, the Dashboard can preview choices. The Vault derives missing parent names and symbols from published paths.
3. For an application rollback, rebuild both apps with the flag unset before any schema change. Preserve saved keys. Turning the flag off does not restore previous article URLs.

## Applying and testing migration 0010

Check the target against both the Drizzle and Supabase migration histories first. Stop on drift. Avoid replaying an entire journal on a database with separately installed migrations.

1. Pause editorial writes and review every existing article, category, tag, foreign key, reader and authorization rule. Prepare a recovery copy and capture counts and checksums. [0010](../../drizzle/0010_separate_vault_and_blog.sql) expects the 0009 reader and an empty database or exclusively development Vault content. Mixed or production data requires a different migration.
2. Run the entire migration in one transaction on a test database. For a reviewed, nonempty development dataset only, set `SET LOCAL bubbles.vault_history = 'development'` inside that transaction before the migration. The existing four tables move intact. Both Blog schemas and the production Vault start empty.
3. Run [role and schema assertions](../../__tests__/drizzle/editorial-access.sql), [publication scenarios](../../__tests__/drizzle/editorial-scenario.sql) and [author checks](author-cards.md). Scenarios simulate writing, publishing, withdrawing and guest reads. Use a disposable database or roll back the test transaction. Verify the app list, reader and nested article links against the expected counts.
4. Rehearse the reverse operation before applying the reviewed migration. Verify data, policies and the guest projection again immediately after applying it.

## Recovery

Roll back an uncommitted transaction on any mismatch. After commit, pause writers and compare all four schemas with the cutover snapshot. If anything has changed, preserve the new records and prepare a reviewed reconciliation. Never drop populated schemas. For an unchanged snapshot, rehearse a compensating migration that restores the prior table locations, constraints and author reader while keeping development data hidden from public clients. Restore the matching Dashboard and Vault release together. Recheck all guest permissions before re-enabling writes.

See [the shared data contract](../../../../docs/contracts/application-data.md) for role and credential boundaries.
