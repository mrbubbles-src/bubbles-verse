# Public author cards

Only authors with at least one published production article in the Coding Vault or Blog appear in `public.published_author_profiles`. The available columns are `id`, `displayName`, `slug`, `avatarUrl` and `bio`. Join the public ID to `content_items.authorProfileId` or `profile_social_links.profileId`. Email, Auth user ID, internal role and timestamps stay on the protected profile. The Dashboard reads the full record on the authorized server path.

## Access path

[0005](../../drizzle/0005_published_author_profiles.sql) removes the old published-author read policy from `public.profiles` and creates a five-column view. It grants read access only to existing readers of the two source tables.

[0009](../../drizzle/0009_restrict_author_card_reader.sql) keeps the public view and its grants. It uses `security_invoker` and `security_barrier`. The private source belongs to `bv_author_card_reader`, a non-login role with no RLS bypass. The role may read only the five display fields and the author/status pair for published items. Separate policies enforce the published-only filter on both source tables. It cannot change source records. No role grants to API users or new exposed schemas are needed.

[0010](../../drizzle/0010_separate_vault_and_blog.sql) rebinds the private reader and social-link policy to production. Publishing in `coding_vault_dev` or `blog_dev` cannot expose an author card or a social link. The local Vault server can read an article author's display name and avatar using its own scoped reader.

## Verification and recovery

- Inspect the target's actual policies, column grants, authorized consumers and journals. Do not replay older migrations on an independently updated installation.
- In a transaction, apply the reviewed migration. Run [the projection checks](../../__tests__/drizzle/published-author-profiles.sql) and [the reader checks](../../__tests__/drizzle/author-card-reader.sql). Test `anon`, an unbound `authenticated` session, an authorized Dashboard session and an unpublished test author. Use counts for visibility checks. Discard test records.
- The guest role should see zero full profiles and exactly one public card per author with published production items. Verify that role access on the server still works. Check Supabase security advisors.
- After 0010, restore [the matching table layout](vault-environments.md) before considering a reader rollback. On the pre-0010 schema only, restore the restricted five-column view from 0005 while preserving its grants. Remove the private view, dedicated policies and role in dependency order. Keep the old full-profile public policy disabled. Run the visibility checks again.

See [PostgreSQL view permissions](https://www.postgresql.org/docs/17/sql-createview.html) and [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).
