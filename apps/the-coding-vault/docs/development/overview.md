# The Coding Vault — developer guide

## What this app is

A **content + admin** style Next.js app: **MDX** and **Editor.js** for rich text, **Drizzle ORM** against **PostgreSQL**, **JWT** session pattern (`jose`), password hashing (**bcryptjs**), and **Cloudinary** (plus **`next-cloudinary`**) for media. It consumes **`@bubbles/ui`** for shared primitives and Tailwind tokens.

With `VAULT_CONTENT_ENABLED=1` this app is a reader for [Dashboard publications](../../../dashboard/docs/development/vault-environments.md). The earlier standalone schema and login routes belong to the legacy path.

## Monorepo commands

```bash
bunx turbo dev --filter=the-coding-vault
# or
cd apps/the-coding-vault && bun run dev
```

## Environment

Choose a mode in [the app README](../../README.md). In Dashboard mode set server-only `VAULT_CONTENT_ENABLED=1` and `DATABASE_URL`. Credentials for legacy accounts are unnecessary. This mode takes precedence over `THE_CODING_VAULT_ENABLE_NO_DB_FALLBACK`.

For standalone development, leave the reader off and keep the default no-database fallback unless you have an isolated legacy database.

| Area         | Typical variables                                                                      |
| ------------ | -------------------------------------------------------------------------------------- |
| Database     | `DATABASE_URL`, sometimes `DIRECT_URL` for hosted Postgres (migrations vs pooled URL). |
| Auth         | `JWT_SECRET` (long random), strength requirements enforced in code.                    |
| App          | `NEXT_PUBLIC_APP_URL` for absolute links and callbacks.                                |
| Media        | `NEXT_PUBLIC_CLOUDINARY_*`, `CLOUDINARY_API_SECRET`.                                   |
| Integrations | `DISCORD_WEBHOOK_URL`, Supabase-related tokens if you use CLI or auth bridge.          |

## Database and Drizzle

[The publication reader](../../lib/published-vault.ts) selects a fixed schema and sets a restricted role inside a read-only transaction. Navigation only includes categories attached to published entries. React deduplicates reads within a request. The category API sends `no-store`. A missing, draft or withdrawn entry returns Next.js `notFound()` even when its slug is known.

The [Dashboard migration directory](../../../dashboard/drizzle) owns the shared schema. Keep this app’s older [Drizzle schema](../../drizzle/db/schema.ts), migrations and seed commands confined to disposable standalone databases.

## Content stack

- **Public entry rendering:** the reader receives the published Markdown. Legacy entries convert Editor.js blocks. Both render via **`@bubbles/markdown-renderer`** in the Vault route. Import `@bubbles/markdown-renderer/styles/renderer` from the Vault layout for syntax highlighting variables and inline-code styles.
- **Editor.js:** Plugin set in dependencies — upgrading **@editorjs/\*** majors can change JSON output; regression-test save/load when bumping versions.
- **Legacy MDX app config:** if `next.config.ts` still carries MDX support for historical reasons, treat the shared renderer package as the source of truth for public entry rendering behavior.

## Auth and security

- Treat **`JWT_SECRET`** like production credentials — rotate if leaked.
- Passwords: **bcryptjs** only; never log raw credentials.
- Prefer server components or server actions for secret-bearing operations; keep Cloudinary signatures server-side.

## Media

- Configure upload presets and folders in Cloudinary; restrict transformations in code to what you need (avoid open-ended eager transforms).

## Shared UI

Import **`@bubbles/ui/globals.css`** in the app root layout. Prefer package **shadcn** paths for buttons/forms to match other apps.

## When things go wrong

| Symptom                     | Check                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| Migrations fail             | `DATABASE_URL` vs `DIRECT_URL`, SSL mode, drizzle folder state.                                  |
| JWT invalid after deploy    | Secret mismatch across Vercel envs, clock skew rare but possible.                                |
| Images broken               | Cloudinary cloud name / API key / unsigned vs signed URLs.                                       |
| Build differs locally vs CI | Env not listed in `turbo.json` — see [docs/tooling.md](../../../../docs/development/tooling.md). |

## Related docs

- App [README.md](../../README.md) — scripts and env list.
- **Root** [docs/architecture/monorepo.md](../../../../docs/architecture/monorepo.md) — monorepo boundaries.
