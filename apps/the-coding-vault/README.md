# The Coding Vault (`apps/the-coding-vault`)

## Vaulty

The knowledge keeper has three exports in `public/images/`. Use `homelogo.png` for the full wordmark, `vaulty.png` for the character with the journal and key, and `icon.png` for small spaces. The two sidebars share `VaultBrand`. The app icons use the simplified face. The social preview at `/api/og` embeds the local wordmark at build time.

Knowledge / CMS-style application: **Next.js 16**, shared **`@bubbles/markdown-renderer`** + **MDX**, **Editor.js**, **Drizzle ORM**, **PostgreSQL** (often via Supabase or any hosted Postgres), **JWT** auth (**jose**), **bcryptjs**, **Cloudinary** media, and shared **`@bubbles/ui`**.

**Status:** Active development — verify `drizzle/` and routes in source when docs and code disagree.

Current baseline in this workspace is validated against **Next.js 16.5.0**.

Vault articles render editor embeds from supported HTTPS player URLs. Older GitHub Gist embeds open as links to the original Gist.

Public sign-up always uses the database's guest role. The login endpoint sets the session cookie only after authentication. Keep credentials, user records and tokens out of both browser and server logs.

## Quick start (monorepo)

```bash
cd /path/to/bubbles-verse
bun install
cp apps/the-coding-vault/.env.example apps/the-coding-vault/.env
# edit .env — database URL, JWT secret, Cloudinary, etc.

bunx turbo dev --filter=the-coding-vault
```

After installing dependencies at the root, start just this app with

```bash
cd apps/the-coding-vault
bun run dev
```

## Scripts

| Script              | Purpose                                                             |
| ------------------- | ------------------------------------------------------------------- |
| `bun run dev`       | Next development server.                                            |
| `bun run build`     | Production build.                                                   |
| `bun run start`     | Run built app.                                                      |
| `bun run lint`      | ESLint.                                                             |
| `bun run typecheck` | TypeScript check.                                                   |
| `bun run seed`      | `tsx ./drizzle/db/seed.ts` — development data (verify before prod). |

Database schema and migrations live under **`drizzle/`**. Use Drizzle Kit (`bunx drizzle-kit …`) after schema changes; commit generated SQL.

Public Vault entries now render stored Editor.js content through
**`@bubbles/markdown-renderer`**. The app imports
**`@bubbles/markdown-renderer/styles/renderer`** from the Vault layout instead
of maintaining local Shiki renderer variables.
Published articles preserve nested toggles. The legacy `VaultImage` and
`VaultChecklist` tags resolve to the shared renderer. Author profiles open by
keyboard, click or hover. Publication dates use Europe/Berlin.

The legacy entry editor submits JSON to `POST /api/vault/save-entry`. The route uses the authenticated session for authorship and the existing submission role policy. The database creates entries as unpublished. Sidebar data includes only published entries. The no-database fallback rejects writes.

The static sidebar renders anonymously. A mounted account menu refreshes its
session when the page regains focus or is restored from browser history.
Both user menus sign out through `POST /api/auth/logout`. Browser helpers must
stay independent of the server-only JWT and cookie modules. A failed request
leaves the current view in place and shows a retry message.

## Environment (summary)

Required shape depends on features you enable; **`.env.example`** is authoritative. Commonly:

- **DB:** `DATABASE_URL`, optional `DIRECT_URL`
- **Auth:** `JWT_SECRET`
- **App URL:** `NEXT_PUBLIC_APP_URL` sets the HTTP(S) origin for metadata. If invalid or absent, the layouts use `https://thecodingvault.mrbubbles-src.dev`.
- **Cloudinary:** `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Optional:** `DISCORD_WEBHOOK_URL`, Supabase CLI tokens, `THE_CODING_VAULT_ENABLE_NO_DB_FALLBACK`

Cloudinary uses its shared CDN by default. Set `NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN=true` only for an account with a dedicated CDN. This public switch accepts the literal `true`. Empty or other values select the shared CDN. Keep `CLOUDINARY_API_SECRET` server-side.

Cross-check new vars with root [`turbo.json`](../../turbo.json) `env` lists if builds look cached or wrong.

The optional Discord error report is visitor-initiated. The server sends a fixed notice and, if available, the numeric Next.js error digest. Messages, stack traces, causes and URLs are excluded. Without a webhook or after an unsuccessful delivery the endpoint returns 503. Page retry works independently.

## Documentation

- **[docs/development/overview.md](docs/development/overview.md)** — Drizzle workflow, content stack, auth/media notes, troubleshooting.
- **[CHANGELOG.md](CHANGELOG.md)** — app-scoped history.

Public vault articles render stored EditorJS blocks through the shared data-only Markdown renderer. Code samples preserve literal text and checklist links accept the same web, email, telephone and relative targets as article links.
