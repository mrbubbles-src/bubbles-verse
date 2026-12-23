# Vault and Blog environments

The Dashboard owns the migrations for both apps. The [Vault section](../../app/%5Blang%5D/%28dashboard%29/vault/vault-section.tsx) displays the active environment and streams the page while each route checks the current session. An article can be published in development and still be absent from production. There is no automatic promotion. The Blog has storage and an inactive module, with no editor or public route.

| App          | Local development  | Vercel Production   | Tables                                                                    |
| ------------ | ------------------ | ------------------- | ------------------------------------------------------------------------- |
| Coding Vault | `coding_vault_dev` | `coding_vault_prod` | `content_items`, `content_item_tags`, `vault_entries`, `vault_categories` |
| Blog         | `blog_dev`         | `blog_prod`         | `content_items`, `content_item_tags`                                      |

## Reading and writing

- Use [the server environment](../../../../packages/database-access/README.md) to choose one of the [fixed table sets](../../drizzle/db/editorial.ts). Previews, local production builds and unknown environments have no editorial data target.
- Keep Dashboard session and owner/editor checks in front of [Vault transactions](../../lib/vault/database.ts). Each transaction uses a matching `bv_vault_dev_writer` or `bv_vault_prod_writer` role. Writers can reference the registered module. The app and content type are constrained to `vault` / `vault_entry` or `blog` / `blog_post`.
- The [public Vault](../../../the-coding-vault/README.md) uses read-only transactions and the matching reader role. Readers see published Markdown, the associated taxonomy and permitted attribution fields. Editor state, drafts and login identifiers remain inaccessible. Supabase client roles have no direct access to the four schemas.
- Author identities, social links and module registration remain shared in `public`. Only production publications activate [public author cards](author-cards.md). Profile changes can affect both environments.
- New editor uploads use `bubbles-verse/<development|production>/coding-vault/entries`. Existing URLs stay valid. A public Cloudinary URL remains accessible to anyone who has it.

## Applying and testing migration 0010

Check the target against both the Drizzle and Supabase migration histories first. Stop on drift. Avoid replaying an entire journal on a database with separately installed migrations.

1. Pause editorial writes and review every existing article, category, tag, foreign key, reader and authorization rule. Prepare a recovery copy and capture counts and checksums. [0010](../../drizzle/0010_separate_vault_and_blog.sql) expects the 0009 reader and an empty database or exclusively development Vault content. Mixed or production data requires a different migration.
2. Run the entire migration in one transaction on a test database. For a reviewed, nonempty development dataset only, set `SET LOCAL bubbles.vault_history = 'development'` inside that transaction before the migration. The existing four tables move intact. Both Blog schemas and the production Vault start empty.
3. Run [role and schema assertions](../../__tests__/drizzle/editorial-access.sql), [publication scenarios](../../__tests__/drizzle/editorial-scenario.sql) and [author checks](author-cards.md). Scenarios simulate writing, publishing, withdrawing and guest reads. Use a disposable database or roll back the test transaction. Verify the app list, reader and nested article links against the expected counts.
4. Rehearse the reverse operation before applying the reviewed migration. Verify data, policies and the guest projection again immediately after applying it.

## Recovery

Roll back an uncommitted transaction on any mismatch. After commit, pause writers and compare all four schemas with the cutover snapshot. If anything has changed, preserve the new records and prepare a reviewed reconciliation. Never drop populated schemas. For an unchanged snapshot, rehearse a compensating migration that restores the prior table locations, constraints and author reader while keeping development data hidden from public clients. Restore the matching Dashboard and Vault release together. Recheck all guest permissions before re-enabling writes.

See [the shared data contract](../../../../docs/contracts/application-data.md) for role and credential boundaries.
