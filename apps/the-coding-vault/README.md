# The Coding Vault (`apps/the-coding-vault`)

## Languages and articles

`/robots.txt` links to the bilingual `/sitemap.xml`. The request uses the sidebar’s published categories and includes the home page, library and current article URLs. Nested slugs keep their path segments. There is no cross-request list to retain a withdrawn URL. A failing Dashboard reader fails the request instead of serving a previous list. Preview deployments advertise no links.

The [deployment configuration](vercel.json) targets Frankfurt, near the database. The [public reader](lib/published-vault.ts) allows two connections per instance with one statement in flight per connection. Setup and each query have two seconds each, queueing has three and cancellation has one. See the [reader performance check](docs/development/reader-performance.md) for measurements and verification steps.

The home page, theme switch and **All posts** link render while the category tree loads. The switch toggles light and dark directly. The sidebar shows an error if its read fails. A successful empty read removes all categories.

The library and sitemap share the sidebar's published entries. Opening **All posts** updates the persistent sidebar from that same response. It needs no extra API call or polling. To verify, open a post in a test Vault, withdraw the last published post in its category and select **All posts** without reloading. The link and its empty branch must disappear in both places, even if drafts remain.

The article loading boundary lives under `vault/[...slug]`. Keeping it off the library route lets readers see **All posts** in the HTML even when JavaScript is off. The library skips article prefetches. Next 16.5 supplies encoded path segments to the page and decoded segments to metadata and image handlers. When upgrading, check the article body, title, preview image and canonical URL on a path such as `css/Größen & Maße`.

Open `/de/vault` or `/en/vault`. Bare links keep their slug and use the browser language. The language changes the controls, date labels and fallback copy. Published articles keep their original content, title and description in both languages. The public page and `/api/og/{lang}/vault/{slug}` read the same publication state. A missing or private post shows a not-found page with no indexing and its image returns HTTP 404.

## Vaulty

The knowledge keeper has three exports in `public/images/`. Use `homelogo.png` for the full wordmark, `vaulty.png` for the character with the journal and key, and `icon.png` for small spaces. The public library uses `BubblesSidebarLayout`. The legacy admin retains `VaultBrand`. The app icons use the simplified face. [Link previews](../../packages/social-cards/README.md) at `/api/og` and `/api/og/vault` use Vaulty. A public entry has its own image at `/api/og/vault/<slug>`. The image endpoint returns 404 for drafts, withdrawn content and unknown paths. A streamed HTML response can show the noindex not-found page with HTTP 200. Admin views keep the generic image.

Knowledge / CMS-style application: **Next.js 16**, shared **`@bubbles/markdown-renderer`** + **MDX**, **Editor.js**, **Drizzle ORM**, **PostgreSQL** (often via Supabase or any hosted Postgres), **JWT** auth (**jose**), **bcryptjs**, **Cloudinary** media, and shared **`@bubbles/ui`**.

**Status:** Active development — verify `drizzle/` and routes in source when docs and code disagree.

Current baseline in this workspace is validated against **Next.js 16.5.0**.

Vault articles render editor embeds from supported HTTPS player URLs. Older GitHub Gist embeds open as links to the original Gist.

## Read Dashboard publications

Enable `VAULT_CONTENT_ENABLED=1` and provide the server's `DATABASE_URL` for the [Dashboard-managed schemas](../dashboard/docs/development/vault-environments.md). Restart the server after changing the environment.

Use the [local reader contract test](../dashboard/docs/development/vault-environments.md#reader-contract) after building this app to verify publication, draft visibility and withdrawal in both languages.

Run `bun run db:check:reader dev` or `bun run db:check:reader prod` in this directory with the actual reader's server-only `DATABASE_URL` in the environment. The [PostgreSQL 17 check](scripts/check-reader-access.mjs) reads catalog metadata in one read-only transaction. It expects a dedicated login with only the matching reader membership (`INHERIT FALSE, SET TRUE`, no admin option). It checks effective column grants, Vault routine access and active row security before and after the role switch. It neither changes grants nor prints connection details. A successful check only applies to that connection. Policy behavior is covered separately by the local tests.

- Local `next dev` reads `coding_vault_dev` at [vault.mrbubbles.test:3001](http://vault.mrbubbles.test:3001) or [localhost:3001](http://localhost:3001) from loopback. Vercel Production reads `coding_vault_prod`. Previews, local production builds and other targets have no reader.
- For a different local port, set `NEXT_PUBLIC_BUBBLES_DEV_PORTS=the-coding-vault=3101` and start Next with `--port 3101`. The alternative must match the running server’s `PORT`. Host and loopback checks still apply.
- The sidebar and **All posts** group published entries under their parent. Only the parent has an icon. Each branch opens independently. A legacy post directly assigned to a parent stays reachable. To load exact parent labels, order and icons, follow the [Dashboard migration steps](../dashboard/docs/development/vault-environments.md#category-links-and-icons).
- The sidebar and `/vault/[...slug]` share request-scoped reads. Published articles can use nested slugs. Drafts and draft-only categories are omitted. Only the Dashboard edits entries.
- This mode disables legacy credentials, sign-up, article writes and image uploads. With the reader off, the default fallback supports UI work without a database. Keep credentials, user records and tokens out of logs.

## Public guide

The home page and `/llms.txt` link to `/de/guide.md` and `/en/guide.md`. Both static guides point to the library. They never copy mutable article titles or text, query the database or read a session.

## Quick start (monorepo)

```bash
cd /path/to/bubbles-verse
bun install
cp apps/the-coding-vault/.env.example apps/the-coding-vault/.env
# Choose the reader mode and set the matching server variables.

bunx turbo dev --filter=the-coding-vault
```

After installing dependencies at the root, start just this app with

```bash
cd apps/the-coding-vault
bun run dev
```

## Scripts

| Script              | Purpose                                                |
| ------------------- | ------------------------------------------------------ |
| `bun run dev`       | Next development server.                               |
| `bun run build`     | Production build.                                      |
| `bun run start`     | Run built app.                                         |
| `bun run lint`      | ESLint.                                                |
| `bun run typecheck` | TypeScript check.                                      |
| `bun run seed`      | Legacy seed for an isolated, disposable database only. |

The Dashboard owns migrations for shared Supabase content. Never apply this app’s legacy `drizzle/` migrations or seed to that project.

The isolated legacy submission form and API recheck the signed-in account role. Guests can submit text drafts in categories with a published post. Their suggested order uses published posts only. A moderator or superadmin can start a category and upload a public image. The editor receives category IDs and labels without any nested entries. Unpublished articles stay out of public article and navigation queries.

The guest's slug is a suggestion. The server keeps an available slug. If it is already reserved, the server saves a separate unpublished draft with a random suffix and returns the same success response. The existing entry stays untouched. Review the final path before publishing a legacy draft.

Dashboard entries use server-serialized Markdown. Legacy entries convert stored Editor.js blocks. Both render through
**`@bubbles/markdown-renderer`**. The app imports
**`@bubbles/markdown-renderer/styles/renderer`** from the Vault layout instead
of maintaining local Shiki renderer variables.
Published articles preserve nested toggles. The legacy `VaultImage` and
`VaultChecklist` tags resolve to the shared renderer. Author profiles open by
keyboard, click or hover. Publication dates use Europe/Berlin.

The legacy entry editor submits JSON to `POST /api/vault/save-entry`. The route uses the authenticated session for authorship and the existing submission role policy. The database creates entries as unpublished. Sidebar data includes only published entries. The no-database fallback rejects writes.

Legacy uploads create public assets immediately. `POST /api/vault/image-upload` requires the same browser origin and a `MODERATOR` or `SUPERADMIN` role in both the session and the current legacy user record. Self-registered guests can submit text drafts. The shared [image validator](../../packages/cloudinary/src/images.ts) accepts one JPEG, PNG or WebP up to 4 MiB, strips metadata and re-encodes it as WebP. The server chooses a new asset ID in `vault-uploads`. Never send private material to this endpoint.

In legacy mode the sidebar renders anonymously. A mounted account menu refreshes its
session when the page regains focus or is restored from browser history.
Both user menus sign out through `POST /api/auth/logout`. Browser helpers must
stay independent of the server-only JWT and cookie modules. A failed request
leaves the current view in place and shows a retry message.

## Environment (summary)

Required shape depends on features you enable; **`.env.example`** is authoritative. Commonly:

- **Dashboard content:** `VAULT_CONTENT_ENABLED=1`, `DATABASE_URL`
- **Isolated legacy database only:** `DATABASE_URL`, optional `DIRECT_URL`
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

## License

See the [repository license](../../LICENSE) and [license scope](../../LICENSE-SCOPE.md). Rights granted under the [previous MIT notice](PREVIOUS-MIT-NOTICE.txt) remain unaffected.
