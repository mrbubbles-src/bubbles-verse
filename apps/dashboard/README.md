# Dashboard

The Dashboard manages Bubbles-Verse content, editorial permissions and the owner's optional AI tools. See [migration history and access checks](docs/development/database-migrations.md) before making database changes.

## Private discovery

The public `/llms.txt` says only that the Dashboard is private. There is no sitemap or public directory. Keep both the HTML robots metadata and the site-wide `X-Robots-Tag` header. The sign-in page remains crawlable so readers can see `noindex`. Access checks still run independently.

## Stack

- Next.js 16 App Router
- React 19
- Tailwind CSS 4
- Shared workspace packages from `@bubbles/*`

## Documentation

Start with the [Dashboard documentation index](docs/README.md) for the current design direction, implementation notes, and reference assets.

## Languages

Page paths below are relative to `/de` or `/en`. The proxy forwards older page links using the browser preference, with German as the fallback. The language switch keeps filters and fragments. The selected interface language is independent of the selected website text, and never translates stored content. The App Router changes language in the current document. Each locale has its own layout, so save unsaved fields before switching. The pending session screen renders a decorative globe and reserves the space for its neighbors. The first breadcrumb uses the same translated title as the home page.

Use `getCopy()` in Server Components and `useCopy()` in client components. German interface text is the source for [English copy](i18n/en.json). Use `href` for ordinary pages. Keep `/auth` and `/api` paths unchanged. Server Actions only use the validated language hint to prefix app-owned destinations. Refresh both localized paths when changing shared data.

## Current scope

- [Website homepage, career and mascot editors](docs/development/website-sections.md) let the owner add, reorder and publish bilingual entries at `/website/texts`, `/website/career` and `/website/mascots`.
- [Website projects](docs/development/website-projects.md) at `/website/project-texts` let the owner manage bilingual descriptions, images, links, mascots, pin slots and explicit publication. [Optional text suggestions and translations](docs/development/project-texts.md) use the local API by default when configured. Translation also covers the homepage (including the portrait location), career entries and mascots. Local ChatGPT access requires an explicit selection. Vercel Production requires a dedicated API key and a specific owner.
- [Private AI usage](docs/development/ai-usage.md) at `/ai-usage` shows token counts, estimated API costs and a separate plan comparison.
- `/login` starts the owner-only GitHub OAuth flow through Supabase.
- [Home](#dashboard-home) groups permitted Website and Coding Vault actions. Search opens pages and creation forms or finds posts. The header's [app menu](../../packages/ui/README.md#app-navigation) opens another app in a new tab.
- The sidebar groups collapse independently. Find the profile in the footer and local edits under `Entwürfe`.
- See the [dashboard design notes](docs/design/calm-creative-dashboard-visual-spec.md) for shared colors, typography and visual references.
- Protected routes include `/profile`, `/account`, `/vault`, `/vault/categories`, `/vault/drafts`, `/vault/entries` and `/vault/entries/new`.
- `/profile` now gives every legit dashboard user a dedicated author-profile screen for display data, slug, avatar, bio, and the first fixed social links.
- `/account` now lets Owners manage the private dashboard allowlist, including `dashboard_access` and `user_role`.
- `/vault` now acts as the real landing page for the Coding Vault area with editorial stats, recent activity, and direct shortcuts into authoring.
- `/vault/categories` now ships the first real editorial CRUD screen for the Coding Vault category tree.
- `/vault/entries` now shows the first real editorial list, `/vault/entries/new` creates entries through `@bubbles/markdown-editor`, and `/vault/entries/[id]` edits existing entries in the same flow.
- The row-level icon actions in the Vault tables now use extra-large desktop touch targets and shared token colors so edit, preview, expand, and delete affordances read clearly.
- Vault editorial statuses use shared yellow `Entwurf` and green
  `Veröffentlicht` badge variants from `@bubbles/ui`.
- `/vault/preview/new` and `/vault/preview/[id]` now open the current draft or saved entry as a fullscreen preview in a separate tab without being treated like another editor route in the sidebar.
- During session checks the Dashboard renders a neutral shell with no account details or controls. Once authorized, the route and page fallbacks reserve space for lists, projects, Website content, usage or the profile. A single translated status describes the wait.
- Shared fonts, globals, theme provider, and toast host are wired in.
- Dashboard styles import `@bubbles/markdown-renderer/styles/renderer` so Vault previews receive shared markdown renderer CSS such as inline-code styling and code color variables.
- Redirect-based success/error toasts for `/account`, `/profile`, `/vault/categories`, and `/vault/entries` now run through one shared dashboard bridge in the `(dashboard)` layout instead of per-page wrappers.
- The app is configured to consume shared source packages from the monorepo.

## Run locally

From the monorepo root:

```bash
bun install
bunx turbo dev --filter=dashboard
```

From the app folder:

```bash
cd apps/dashboard
bun run dev
```

The checked-in `dev` script binds to `http://dashboard.mrbubbles.test:3004`.

## Quality checks

```bash
cd apps/dashboard
bun run test:run
bun run lint
bun run typecheck
bun run build
```

Run `bun run db:test` with PostgreSQL 17 tools on your path to exercise the [SQL contracts in a disposable local cluster](docs/development/database-migrations.md#local-contract-tests).

Run `bun run db:test:knowledge` for the [internal Knowledge Space services](docs/development/knowledge-spaces.md). Their Dashboard endpoints require a dedicated database login and a verified session. The [API and MCP endpoints](docs/development/knowledge-api.md) have a separate agent login. The [synthetic MCP pilot](docs/development/vault-agents.md) is a separate test with no database access.

Follow [Activating Vault knowledge](docs/development/knowledge-activation.md) for role provisioning, owner binding, first-client checks and shutdown. [Optional MCP OAuth](docs/development/knowledge-oauth.md) describes the external issuer contract and consent tests.

Check each dedicated PostgreSQL login with the [read-only role checks](docs/development/knowledge-activation.md#verify-the-logins) before enabling traffic.

Use the [private plugin guide](docs/development/knowledge-plugin.md) to package the skill and remote MCP settings offline. Verify discovery with `bun run vault:plugin:check` or exercise an isolated Codex installation and OAuth flow with `bun run db:test:plugin`.

Use `bun run db:bench:knowledge` to compare [search performance and result stability](docs/development/knowledge-spaces.md#measuring-retrieval) across the upgrade on a synthetic corpus.

After building `apps/the-coding-vault`, use `bun run db:test:stack` with OpenSSL on your PATH for the [compiled Dashboard and reader scenario](docs/development/knowledge-activation.md#local-publication-test). This replaces the local Dashboard build with a test build.

Run `bun run db:test:recovery` with PostgreSQL 17 server and client tools to [rehearse a logical restore and reconcile access changes](docs/development/knowledge-activation.md#recover-from-a-backup) in an isolated cluster.

Vitest runs `.test.ts` files in the Node environment and `.test.tsx` files in jsdom. Both projects share Next.js mocks. Only the DOM project loads Testing Library and the media query stub. Use `bun run test:run --project node` or `--project dom` for focused checks.

`bun run typecheck` now runs `next typegen` first so Next's generated route types stay in sync before plain `tsc` validation runs.

The Drizzle/Postgres client is cached process-wide so local Next.js HMR does not open fresh Supabase connections on every reload. Each instance uses up to three connections. Connection setup has a three-second timeout, queueing four seconds, each query eight seconds and cancellation one second.

The [Vercel configuration](vercel.json) runs Dashboard functions in Frankfurt (`fra1`), near Supabase in `eu-central-1`. After deployment, check the function region in the deployment summary. Measure the first visit to a protected page through the end of its streamed response, separately from a repeat visit in the same tab. The first bytes can arrive before the session and database reads finish.

## Caching

- Next.js Cache Components are enabled for the dashboard.
- Auth and allowlist checks stay outside `use cache`; `requireDashboardSession()` uses React `cache()` only to dedupe work inside a single request.
- Stable dashboard reads use the shared `dashboard` cache profile and explicit tags from `lib/cache/tags.ts`.
- Website project lists queue projects and mascot options together after the owner check and transaction-local role change. The public feed queues all four reads on one read-only, repeatable-read transaction. Validate links after the reads finish and reject the entire response if any read fails.
- Server Actions invalidate fresh reads with `updateTag(...)`; Route Handlers use `revalidateTag(..., { expire: 0 })`.
- The `dashboard` profile uses 5 minutes for stale and revalidate and 1 hour for expiry. The App Router can reuse visited dynamic pages in the same tab for 5 minutes. Other editors’ changes can take that long to appear on a return visit. Server requests still check the session and permissions.
- After a successful write, invalidate the affected tags or paths. Clients using Route Handlers also refresh the router after saving. To check this, revisit a page via the sidebar, save an edit, then reopen the page and check for a fresh read.
- Sign-in and sign-out notify other open Dashboard tabs to reload. Only the change signal crosses tabs. A restored document or a tab that regains focus without its session cookie rechecks access on the server.

## Shared packages

- `@bubbles/ui` - shared globals, fonts, shadcn-style primitives, utilities
- `@bubbles/theme` - shared theme provider and theming behavior
- `@bubbles/footer` - shared legal and privacy links on the login screen and in the app shell
- [`@bubbles/social-cards`](../../packages/social-cards/README.md) - `/api/og` shows Orbit. The same public image covers login and all private routes without access to the current session or any stored content.
- `@bubbles/website-content` - shared project description limits and visible character counts
- `@bubbles/eslint-config` - shared lint configuration
- `@bubbles/typescript-config` - shared TypeScript baseline

## Environment

`bun run build` validates `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the optional cookie domain before image preparation and compilation. Use [the environment example](.env.example) to configure a fresh checkout. Route type generation can run without these values. The same validator still runs when the app reads the settings.

```env
NEXT_PUBLIC_APP_URL=http://dashboard.mrbubbles.test:3004
NEXT_PUBLIC_AUTH_COOKIE_DOMAIN=.mrbubbles.test
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
DATABASE_URL=...
```

With `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` unset, direct subdomains such as `dashboard.mrbubbles.test` and `dashboard.mrbubbles-src.dev` share cookies with sibling apps on the same parent domain. Other hosts, including preview deployments and localhost, use host-only cookies. Set the variable explicitly to share cookies on another domain you control.

Cloudinary uses its shared CDN by default. Set `NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN=true` only for an account with a dedicated CDN. This public switch accepts the literal `true`. Empty or other values select the shared CDN. Keep `CLOUDINARY_API_SECRET` server-side.

If you change `NEXT_PUBLIC_*` values while `next dev` is already running, restart the dashboard dev server so the browser bundle picks up the new values.

The dashboard checks a [bound GitHub identity and live Supabase session](docs/development/github-access.md). An invitation alone cannot grant access.

The home page, sidebar and search follow the current allowlist role. Guest authors can open their profile, editors can manage Vault content and owners can also manage dashboard access.

After the live session and allowlist checks, editors and owners can use shortcuts while the work lists load. The profile query counts social links for that profile. A single Vault query ranks posts per status, returns up to five of each and supplies both totals.

The dashboard lists recent saved drafts under Continue working. The adjacent list omits posts already shown there. The Vault overview keeps its separate lists.

New user profiles are created on demand. Reloading the profile page or opening it in two tabs reuses the same profile.

## Row Level Security

Start with the [read-only history check](docs/development/database-migrations.md) from `apps/dashboard` using `bun run db:check`. Verify the Dashboard journal against the local files and the separate Supabase migration log before applying any change. On an existing installation, stop if timestamps, hashes or independently installed objects differ. Replaying an older policy can restore broader permissions. Apply only reviewed changes with a recovery plan. See [Website projects](docs/development/website-projects.md) and [public author cards](docs/development/author-cards.md).

- All dashboard tables in `public` now have RLS enabled, plus the private `dashboard_github_allowlist` table as defense in depth.
- Internal dashboard reads require a live GitHub OAuth session, a matching private binding and an enabled invitation. Existing JWT role claims do not override those checks.
- Guests can read active `app_modules` and the display fields and social links of authors published in production.
- [Vault and Blog](docs/development/vault-environments.md) use separate development and production schemas. Migration `0010` moves the existing Vault fixtures to development. Only the matching server roles can read or edit each set of tables. The public Vault serves published records through its own reader.
- Migrations `0005` and `0009` restrict [public author cards](docs/development/author-cards.md) to five fields and grant the private reader no access to email, login IDs or article bodies.
- Owner-only data like the private allowlist is additionally protected by `user_role = owner`.
- Profile self-service stays scoped to the signed-in `auth.uid()`, while Vault structure management is limited to `owner` and `editor`.
- The RLS helper functions live in the `private` schema so the policies do not depend on user-editable `user_metadata`.

## Editorial display and draft saves

The home feed, access table and Vault lists use German dates in `Europe/Berlin` so server and browser agree around midnight. Filters reset when their URL values change. Dashboard editors keep the local draft until a save succeeds. Failed writes show a server message when present and otherwise a neutral explanation. No mutation is retried automatically.

## Auth flow

- The proxy skips Supabase for anonymous requests. It refreshes expiring sessions before protected pages render and forwards cookie changes to the current request and the browser. The server verifies the user and active binding for each request. On `/login`, a browser with an auth cookie returns to the dashboard only after Supabase confirms the user. An expired session can sign in again.
- The proxy matcher covers page routes. API handlers perform their own authorization.
- The request-time allowlist read logs only elapsed time and attempt number for slow calls and retries one transient Postgres statement timeout before surfacing the auth error.
- The sidebar submits a same-origin form to `POST /auth/logout`. It keeps the existing global Supabase sign-out. The optional form field `next` accepts a local dashboard path, including query and fragment. Invalid destinations return to `/login` on the configured origin. URL parameters cannot start a sign-out or supply this destination.
- A GET rechecks dashboard access. Only a confirmed denial clears the current session locally so a revoked account can sign in again. Valid sessions, prefetches and HEAD requests are left alone.
- GitHub OAuth returns to `/auth/callback`, where the PKCE auth code is exchanged for the dashboard session cookie before returning to the localized home. On sign-in only, the host-only cookie `bv-login-lang` carries `de` or `en` for up to ten minutes at `/auth/callback`. The callback clears it. Missing or invalid values fall back to ordinary language negotiation. Permissions are checked independently.
- `requireDashboardSession()` remains the authoritative secure check and logs out stale or unauthorized sessions on the server.
- `requireOwnerSession()` builds on top of that DB-backed session check and protects owner-only routes like `/account`.
- Server checks reject missing provider identities. Editable profile fields only affect presentation.
- The login page keeps Supabase auth errors neutral and does not expose that access is controlled by an internal allowlist.
- A one-time success toast is only shown after a real GitHub OAuth round-trip, not when an already valid session is redirected away from `/login`.

## Account access management

- `/account` is Owner-only and reads from `private.dashboard_github_allowlist`.
- Each invitation stores a GitHub username and verified email. Its private binding pins the numeric GitHub ID and Supabase user UUID.
- The custom JWT claims hook resolves `dashboard_access` and `user_role` against the same session and binding.
- Shared role/summary/form helpers for this area now live in `lib/account/dashboard-access.shared.ts`, while DB reads stay in the server-only `lib/account/dashboard-access.ts` module so client components do not bundle the Postgres driver.
- Dashboard management dialogs now reuse shared `@bubbles/ui` shells for form and staged destructive flows instead of repeating modal wiring per feature.
- Identity fields are immutable in the first UI slice. If a GitHub username or email changes, remove the row and create a new one.
- The dashboard protects the final verified Owner from being disabled or deleted. Pending invitations cannot serve as a replacement.

## Profile

- `/profile` is available to every dashboard user with `dashboard_access = true`.
- The page manages the shared `profiles` row tied to the current Supabase auth user.
- First save also bootstraps a missing profile row, so older accounts do not need manual prep before using the editor.
- Social links currently stay intentionally fixed to `website`, `github`, `linkedin`, and `twitter` so the first public profile use cases remain simple.
- Access role and GitHub identity still come from Auth plus the private allowlist, not from editable profile form fields.
- Public author cards use `published_author_profiles` (`id`, `displayName`, `slug`, `avatarUrl`, `bio`). Match `content_items.authorProfileId` and `profile_social_links.profileId` to the view's `id`. An author disappears from the view when their last production publication returns to draft.

## Dashboard home

The home screen (`Zentrale` in German) offers website and Vault shortcuts to owners. Editors see Vault tools. Guest authors keep their profile link. The AI usage shortcut uses the same server-side visibility check as the sidebar. Totals reflect saved Vault entries.

The search box lists permitted pages and creation shortcuts. Free text can search Vault posts. A shortcut for a new project, mascot or career entry opens its form once and removes the `create` query parameter. Opening a form never publishes content. Collapse a sidebar section with its heading. The icon rail keeps the links reachable.

## Vault categories

- `/vault/categories` is available for `owner` and `editor` roles.
- The page manages `vault_categories` inside the selected Vault schema through a Drizzle transaction.
- V1 enforces a strict two-level tree: top-level categories plus one child layer.
- Categories with children cannot be moved below another parent.
- Positions start at one within each sibling group and stay stable during filtering. Signed sort values still order each group by value and then name. A new category suggests the next value for its chosen parent, capped at 999. Changing parents leaves a manually entered value intact.
- Select the parent first. Only top-level categories have an icon. Use the whole heading to expand a group. Larger trees start collapsed. Search reveals matching children.
- **Arrange** uses complete groups, even from a filtered view. Select a child list and another parent to move a subcategory. Drag a handle or use arrows, Home, End and the move button. Cancel discards the unsaved order. Save renumbers the changed lists from one and rejects stale snapshots.
- Moving a category or changing its slug also changes all affected post URLs, including drafts. Previous URLs stop resolving. Review [URL and category icon rollout](docs/development/vault-environments.md#category-links-and-icons) before enabling custom icons.
- Categories that still have child categories or linked Vault entries cannot be deleted.

## Vault entries

- Dashboard home uses the draft and published counts from `getRecentVaultActivity()`. Only the Vault overview (`/vault`) adds a category count to these figures. Both pages show recent edits and links to editorial tools.
- `lib/vault/entries.ts` owns the cached reads and remains the import path for callers. It re-exports request validation and the create, update, duplicate and delete operations from `lib/vault/entry-writes.ts`.
- Title search on `/vault/entries` runs after a 250 ms pause or immediately on Enter. Changing a filter includes any pending text and resets to page one. A parent includes its children. Removing the subcategory alone keeps its parent. Status totals and row badges toggle filters.
- Each row shows up to two tags. Open `+N` for the rest. Repeated `tag` parameters match all selected tags case-insensitively. The server applies these filters before counting and paging. Each active filter has a remove button.
- The `/account` and `/vault/entries` management lists now build on the shared `@bubbles/ui/components/management-table` shell, which itself wraps the shadcn CLI-installed `table` primitive from `@bubbles/ui/shadcn/table`.
- Existing rows in `/vault/entries` now open the internal fullscreen `/vault/preview/[id]` route directly, so the list-level preview action stays usable even when no separate public Vault app URL is configured locally.
- The entry list shows tags and switches to stacked rows in narrow containers. Keep actions accessible without horizontal scrolling.
- Table and tree actions now prefer the shared tooltip component over browser default `title` tooltips, so icon actions and disabled owner controls stay consistent with the rest of the dashboard.
- Long entry descriptions still truncate in the list, but their tooltip anchor now stays attached to the text itself instead of the full table-cell width.
- The list footer now uses the shared `@bubbles/ui/components/pagination` shell, including the shared page-size selector and compact chip logic.
- Row actions in the entry and category tables now use larger icon buttons so fast editorial actions are easier to hit and scan.
- `/vault/entries/new` uses `@bubbles/markdown-editor` for shared authoring, metadata, draft handling, preview, and image uploads.
- `/vault/entries/[id]` reuses the same editor in edit mode, including current category, tags, metadata, and saved editor content.
- The dashboard route group now owns its own loading, error, and not-found surfaces, while the app root also provides a small global 404 page for unmatched URLs outside the authenticated shell.
- Pick a parent and subcategory before creating a post. A selected subcategory in the list skips this dialog. Direct visits to `/vault/entries/new` also require a valid selection. The editor keeps its live preview.
- Authors edit only the final slug segment. The API validates the category path inside the write transaction. Changing text alone preserves legacy URLs, even for existing posts linked directly to a parent.
- Suggestions combine starter tags with tags saved on Vault posts in this environment. Enter or comma adds a tag. Saving a post makes its tags available in other editors. Removing the last use of a custom tag removes it from future suggestions.
- `/vault/drafts` lists every local draft for the current account and browser. The sidebar links directly to the only draft or opens the list when there are several. Its shortcuts show the latest new post and the latest edit. Discard requires two confirmation steps and removes only the selected browser copy.
- `/vault/entries/new` assigns a fresh `?draft=` identifier. Language changes and previews keep it. Edits use the saved entry ID. Each local key includes the account ID. This separates normal navigation on a shared browser, without encrypting browser storage. Clearing site data removes these drafts.
- Earlier unowned slots remain available through explicit `?draft=resume` links with generic labels. The editor checks the exact scope. A save error keeps the current draft. A newer copy in another tab stops automatic writes from the stale tab.
- Dashboard selects now keep human-readable labels after selection instead of snapping back to raw UUIDs or internal filter values.
- New entry saves go through `/api/vault/entries`, which resolves the registered `vault` module and creates the current author's shared profile on demand.
- Entry updates go through `/api/vault/entries/[id]` and keep the original author while updating the latest editor, category, tags, and serialized content.
- Entry duplicates go through `/api/vault/entries/[id]/duplicate` and reuse content, tags, and category while always creating a new draft copy with a free slug.
- Entry deletes also go through `/api/vault/entries/[id]` and remove the selected Vault’s `content_items` row, letting the existing schema cascades clean up `vault_entries` and `content_item_tags`.
- The save API validates the EditorJS blocks and derives the stored article from those blocks. Previews render the supported Markdown and component data as React elements.
- Reopening a local Vault draft restores the category, custom URL and edited tags. Saving an existing entry refreshes its modification time in the recent activity list.
- Editor image uploads require an active Owner or Editor session. The dashboard checks access before reading the file and chooses `bubbles-verse/<development|production>/coding-vault/entries` on the server. Legacy media stays in place.
- Publishing a development entry only makes it visible in the local Vault. No content is copied to production.
