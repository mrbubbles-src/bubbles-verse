# App data in Supabase

Bubbles-Verse uses one Supabase project. For every new app with server-side data, give the app its own PostgreSQL schema per environment. In the Supabase Table Editor, use the schema selector above the table list. PostgreSQL uses `public` as a default namespace. It does not collect every table in the database.

## Naming and ownership

Choose one stable lower-case app name with underscores. Append `_dev` and `_prod` to it. Use the same short table names in both schemas. For example, `website_dev.projects` and `website_prod.projects` belong to the Website even though their editor runs in the Dashboard. Keep the two schemas adjacent in alphabetical lists. Create a pair when an app needs persistent server data. Local-only apps do not need empty tables.

| Area                                                | Data owner    | Current storage                                                                           |
| --------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| Website texts, projects, career entries and mascots | Website       | `website_dev` and `website_prod` each contain `texts`, `projects`, `career` and `mascots` |
| User identities and authorization                   | Shared access | Supabase Auth and private Dashboard access tables                                         |
| AI usage                                            | Owner         | `private.ai_usage_events` with its existing environment and source rules                  |
| Profiles, social links and editorial modules        | Dashboard     | Existing `public` tables with RLS and a limited public author view                        |
| Coding Vault                                        | Vault         | `coding_vault_dev`, `coding_vault_prod` for articles, tags, entries and categories        |
| Blog                                                | Blog          | `blog_dev`, `blog_prod` for articles and tags. The module is inactive.                    |
| Bubblophy                                           | Bubblophy     | Existing `public.bubblophy_*` tables remain in place                                      |

## Rules for new server-backed features

- Choose the environment on the server with [`applicationStage`](../../packages/database-access/README.md). Use development only in local development and production only in the explicitly configured production deployment. Reject unsupported runtimes such as previews until they have an isolated target. A URL, request field, cookie or client flag cannot switch schemas.
- Keep schema and role names in reviewed SQL. Use fully qualified tables, narrow grants, RLS and transaction-local roles. Test read and write boundaries in both directions. Keep anonymous and signed-in API clients out of internal schemas. Expose only the deliberately published fields through the server.
- Treat draft versus published and development versus production as independent decisions. Publishing in development never promotes an entry to production. Review any content transfer separately, including links, app IDs and media.
- Namespace Cloudinary paths by environment and app. Reject cross-environment references. Separate credentials per environment where the provider allows it. A folder does not restrict delivery of public images.
- App schemas share one physical database, backups, maintenance and privileged administration. Application roles isolate normal access. A database administrator can still access both schemas. Keep migrations and admin connections off public clients.
- Document and verify both directions of a migration. Check dependent queries, database grants, links and active writers. Preserve original data until a cutover and recovery have been tested. Reconcile migration histories before applying a full journal on an existing installation.

See [Website projects](../../apps/dashboard/docs/development/website-projects.md) and [Vault and Blog](../../apps/dashboard/docs/development/vault-environments.md) for the application boundaries. See [Supabase's schema documentation](https://supabase.com/docs/guides/database/tables) for the distinction between schema visibility, grants and RLS.
