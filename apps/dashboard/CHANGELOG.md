# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Manage private spaces, category trees and revocable memberships through the opt-in, session-only Dashboard endpoint. Reject stale grant changes and privileged database logins.
- Check dedicated Vault logins against expected privileges in a read-only transaction and refuse overprivileged service connections at runtime.
- Add isolated, initially empty Knowledge Spaces with two-level categories, revocable memberships and immutable internal revisions. Keep the public Vault and Blog tables separate.
- Add session-only management for scoped API and MCP connections. Separate agent and human logins, cap requests and allow revocation without replacing unrelated keys.
- Add private submissions, review, version history, withdrawal and restoration. Check exact candidate and base revisions before release.
- Let the owner link a private release to an independently published article. Resolve references on demand for authorized readers while both editions remain current.
- Support optional OAuth connections for MCP with explicit consent, issuer and resource checks, and live per-connection restrictions. Exercise authorization, token refresh and scope limits with a disposable Codex client and a separate HTTPS key service.
- Package the Vault skill and remote MCP endpoint in a local ZIP. Exercise a temporary Codex plugin installation, consent, submission, live restrictions and removal against loopback services.
- Test Codex write confirmations with scripted local turns. Verify that cancelling a request sends no MCP tool call and that pending confirmations honor permission changes.
- Expose five scoped knowledge operations over versioned HTTP and MCP when a separate agent database login is configured.
- Let readers browse categories with current releases without a submission grant. Keep empty internal destinations visible only to writers through agent search.
- Reuse PostgreSQL search terms on immutable internal revisions. Keep ranking restricted to current releases and compare matching pages with `bun run db:bench:knowledge`. Add `--mixed` to measure concurrent readers, revision history and insert costs.
- Reject unexpected search fields, scope mismatches and invalid page sizes before returning results to sessions, API clients or MCP.
- Keep independent public article and insight proposals private until the pinned owner approves their exact version and public context.
- Let the owner compare earlier proposal revisions and identify submissions, edits and decisions separately from the public byline.
- Add `bun run db:test` for SQL scenarios and a populated upgrade from 0014, including rollback and retry on isolated PostgreSQL.
- Rehearse a logical Vault backup and restore with `bun run db:test:recovery`. Verify restored grants and review queues, then reconcile revocations and withdrawals made after the snapshot.
- Exercise the compiled Dashboard and public reader together with `bun run db:test:stack` using local authentication and synthetic proposals.
- Test membership and connection grants with two isolated MCP tools for reading and submitting fixed example notes. Existing editorial routes are unchanged.
- Run Dashboard functions in Frankfurt near Supabase to shorten database round trips on first visits.
- Reuse visited pages for up to five minutes in a tab. Refresh after saves and recheck other open tabs on account changes.
- Align the globe across loading and signed-in headers. Start breadcrumbs with Zentrale or Home.

- Keep the page turn and globe visible when switching languages while the translated Dashboard checks the session.

- Show authorized shortcuts while the two work lists load. Read profile completeness with the profile and fetch the two lists and totals in one Vault query. Bound database waits and report slow access checks without user data.
- Keep relative links in the Vault preview anchored to the public article path.
- Separate publication commands and Orbit translation selection from the controls. Bind confirmations to the revision and previews to their source and target.

- Separate parent headers from the inset rows of subcategories. Move subcategories between parent groups. Update the affected post URLs in the same transaction. Preview parent icons before enabling storage with migration 0014. Accept dropped images in website upload fields.

- Search posts while typing and combine removable filters for tags, status and categories. Arrange category groups, their children and roles within a career entry using drag or keyboard controls.

- Align page actions with the breadcrumb, filter posts by status and category, and choose a subcategory before writing. Protect the URL prefix, suggest saved tags and show the latest edit and new draft in the sidebar.

- Group shortcuts by Website and Coding Vault, center icons next to their labels and add keyboard search. Trim repeated page descriptions and AI usage dividers.
- Save multiple local posts and edits per account, including category, preview and language changes.

- Remove the unused profile and statistics panels from the home components. Quick actions, published content and the home data model are unchanged.

- Keep the editor and Markdown preview out of initial navigation scripts by using the draft helpers directly.

- Edit image descriptions for each mascot in German and English. Show a name when no description is available.

- Run server and logic tests without creating a DOM or loading React Testing Library. Keep browser setup for component tests.

- Publish the order of existing projects, mascots and career entries together. Swap pinned and other projects or move them into free slots while keeping private drafts separate.

- Reject failed Orbit requests even if the response looks like a successful suggestion. Keep usage receipts from structured errors.
- Show career symbols, group roles by title and date and preview the Website’s links, Markdown, disclosures and durations.
- Add German and English routes for sign-in, editorial work, account management and private usage. Preserve filters, content IDs and the OAuth callback, refresh both languages after writes and localize the generic public link preview.

### Security

- Mark Dashboard responses as non-indexable and serve a static bilingual privacy notice for agents. Keep the existing access checks.

- Restrict direct API roles to scoped reads on shared Dashboard tables. Verify the isolated Dashboard migration history with `bun run db:check`.

- Keep Vault and Blog articles, tags and taxonomy inside their app and environment. Show the selected Vault environment in the editor, route new media to its folder and restrict public author cards to production publications.

- Serve public author cards through an invoker view and a restricted reader that cannot access profile emails, login IDs or article bodies. Keep the owner editor on its existing authenticated path.

- Bind dashboard access to a verified GitHub ID, Supabase user and active OAuth session. Vault writes, dashboard roles and row policies use the same membership check. Pending invitations cannot replace the last verified owner.

### Fixed

- Match loading placeholders to the session, list, project, section, usage and profile views. Announce loading once and honor reduced motion.

- Let browsers reuse the public SVG tab icon for one hour across page changes in production.

- Report invalid public Dashboard settings at the start of `next build`, before compiling and prerendering routes.

- Restore Vault category editing and subcategory creation from row buttons. Keep positions stable across search and mount only the active form.

- Explain published pin reservations, career highlights and withdrawals. Reveal clipped navigation, account and content labels on demand.

- Stream the signed-in profile inside a loading boundary while checking access for each request.

- Show the loading state during Vault navigation without caching permission checks. Use singular labels when one draft, entry or category is present.
- Use the shared Cloudinary CDN unless a dedicated distribution is explicitly enabled at build time.
- Synchronize access forms and Vault filters with current values. Retain draft edits on failed requests and show consistent editorial dates on server and client.
- Require an explicit same-origin logout form for authorized accounts. Keep revoked sessions local to the current browser and display neutral OAuth failures even when optional storage is unavailable.
- Limited public author cards to published authors' display fields. Full profiles, including email addresses and auth IDs, remain available to authorized dashboard sessions.
- Bound logout redirects to the configured dashboard origin after URL normalization.

- Restored access to login when a stale Supabase cookie remains and kept older open drafts visible after newer articles were published.

- Restricted editor image uploads to active dashboard Owners and Editors and fixed the Cloudinary destination on the server.
- Registered the dashboard RLS policies and home indexes in the Drizzle migration journal.
- Limited home and navigation actions to the destinations available to each dashboard role.
- Kept profile creation idempotent on reload and concurrent first requests.
- Derived Vault content on the server for creates, updates and copies and rendered existing previews with the literal-only Markdown reader.
- Restored the selected Vault category, custom slug and explicitly empty tag list when reopening a local draft.
- Updated the shared content timestamp on Vault saves so recent changes appear in the intended order.

### Added

- Use a single static Orbit preview for shared links without rendering account or editorial data.

- Show the shared legal notice and Dashboard privacy link before and after sign-in.

- Preview owner-requested translations between German and English before replacing selected fields in a website draft. Edit the portrait city and country in both languages.

- Estimate the owner's remaining API budget by monthly renewal day, with browser-specific adjustments and a separate ChatGPT comparison.

- Let the owner draft, publish or restore both languages of the homepage introduction and mascot preface independently in each Website environment.

- Edit career entries, roles and mascots in German and English. Publish them separately from drafts and validate linked projects on mascot changes.

- Manage bilingual Website projects, preview covers and links, assign four optional pin slots and publish or withdraw without a redeploy. Keep development, production and public snapshots separate. Use the Node runtime for Next.js to load the native image decoder consistently under Bun workspaces.

- Track owner-only AI usage in private Supabase storage and show costs, tokens and budget projections by source, feature and model. Keep prompts and responses out of the report.
- Prefer the local API when explicitly configured. Keep plan usage an independent choice and require structured bilingual output for API suggestions.

- Added owner-only project drafts with paired German and English suggestions in one request. Select a model and supported reasoning level, then apply one field or both languages with overwrite protection. The Dashboard isolates local ChatGPT sign-in from production API access and keeps both off in previews.
- Added the shared markdown renderer stylesheet to dashboard styles so fullscreen Vault previews receive inline-code and renderer token styles.
- Added a dashboard TODO note for future app selection in the home quick-start actions once more content apps are managed from the dashboard.
- Added a calm creative dashboard visual spec with checked-in mockup references,
  shadcn-first component rules, and global `@bubbles/ui` colors and fonts as
  the source of truth while scoping the first redesign slice to
  `apps/dashboard`.
- Added shared dashboard auth cookie configuration so Supabase sessions can be scoped to a parent domain like `.mrbubbles.test` or `.mrbubbles-src.dev`.
- Added the first protected dashboard shell with shared sidebar, header, footer, and placeholder account/Vault routes.
- Added the first dashboard home view with quick actions, recent content sections, and app summaries.
- Added an optimistic dashboard `proxy.ts` and shared session-cookie helpers for faster auth redirects.
- Added login feedback for failed OAuth returns plus a one-time success toast after a real sign-in round-trip.
- Added a dedicated `/auth/callback` route so Supabase PKCE logins can exchange the auth code for a cookie-backed dashboard session before redirecting home.
- Added the first owner-only `/account` access-management UI for creating, updating, and deleting rows in `private.dashboard_github_allowlist`.
- Added a DB-backed dashboard access layer so protected routes now resolve `dashboard_access` and `user_role` from the private allowlist table.
- Added the first real `/vault/categories` CRUD workflow with create, edit, and delete handling for the two-level Vault category tree.
- Added the first real Vault entry authoring flow with a `/vault/entries` list, a `/vault/entries/new` markdown-editor screen, and app-local save/upload API routes.
- Added the first `/vault/entries/[id]` edit flow so existing Vault content can be reopened and updated in the same shared markdown-editor surface.
- Added the first real `/vault` overview with quick authoring actions, editorial counts, category context, and the latest touched Vault entries.
- Added direct Vault-entry deletion from the edit flow, including API cleanup and redirect feedback back to the entry list.
- Added server-side filters for `/vault/entries`, including title search, status filtering, and category filtering via query params.
- Added draft duplication for existing Vault entries, including a dedicated duplicate route and a direct jump into the copied edit screen.
- Added a dedicated `/profile` screen so every allowed dashboard user can edit the shared author profile row, including slug, avatar, bio, and fixed social links.
- Added a live dashboard landing page that now reads real identity, profile, and Vault data instead of static mock content.
- Added fullscreen Vault preview routes for create/edit flows so draft content can open in a separate browser tab outside the split editor preview.
- Added a first RLS layer for all dashboard tables plus the private allowlist, using the custom JWT claims `dashboard_access` and `user_role`.
- Added public-read RLS policies for published content, author data, active app modules, and the visible Vault taxonomy so non-dashboard apps can query shared data without login.
- Added a shared dashboard redirect-feedback bridge plus generic helper layer so server-first mutation toasts no longer need per-page wrapper components.
- Added shared dashboard loading, error, and not-found route surfaces so protected routes no longer drop back to generic Next.js fallback UI.
- Added Cache Components support for stable dashboard reads, including shared cache tags and explicit mutation invalidation for account, profile, Vault category, and Vault entry data.

### Changed

- Queue independent Website reads together on the existing transaction connection. Keep the editor checks and the public feed’s single read-only snapshot.

- Separated Vault entry validation and writes from cached reads while preserving the existing entry service exports.
- Reused the shared `@bubbles/supabase-access` cookie and optimistic session-cookie helpers while keeping dashboard authorization inside the app.
- Updated dashboard management dialogs, Vault status badges, and row action icons to use the shared larger dialog typography plus token-colored `@bubbles/ui` status/action variants.
- Removed an unused category query from the dashboard home page. The Vault overview still shows the category count.
- Aligned dashboard home `Entwurf` and `Veröffentlicht` badges with the same shared status variants used across Vault screens.
- Reduced the dashboard proxy to explicit page-route matching plus cookie-presence routing so API, asset, and Next.js development requests no longer perform proxy-level Supabase auth work.
- Added a visible dashboard shell fallback while request-time session and role checks resolve.
- Added development timing logs and one retry for transient Postgres statement timeouts during the request-time dashboard allowlist read.
- Refined the command-center dashboard home with an active topbar search, linked overview affordances, token-colored status badges, and denser one-line content rows.
- Applied the first calm creative visual slice to the dashboard shell, home, and Vault overview using app-local layout recipes over the existing `@bubbles/ui` tokens.
- Split shared dashboard-access helpers from the server-only DB module so the `/account` client bundle no longer pulls in the Postgres driver during Next.js development.
- Aligned the app's Next.js, React, and type package versions with the shared workspace packages to reduce monorepo version drift.
- Reworked the shared dashboard shell navigation to match the redesign playbook, including shorter header copy, `Zugangsverwaltung` in the primary nav, profile access in the sidebar footer menu, and temporary draft children below `Einträge`.
- Reworked the dashboard UI around the redesign playbook: flatter layouts, work-first home and Vault overview, table-first management screens, and a reduced authoring header around the shared markdown editor.
- Replaced the `create-next-app` placeholder metadata and landing page copy with dashboard-specific scaffold content.
- Documented the dashboard environment variables needed for Supabase auth and database access.
- Replaced the temporary root placeholder route with the authenticated dashboard home route inside the `(dashboard)` route group.
- Fixed the login bootstrap so client-side `NEXT_PUBLIC_*` variables are read from explicit public env keys instead of the full `process.env` object.
- Reset the login pending state when GitHub OAuth cannot be started, so the button no longer gets stuck on `Weiterleitung...`.
- Non-allowlisted GitHub sessions are now redirected through server logout so rejected users do not keep a live dashboard session cookie after OAuth.
- Updated the server-side owner fallback so GitHub users from Supabase can be recognized through `user_metadata` when `identities` is empty.
- Replaced the old `.env`-based owner gate with a private-table-based access check, keeping `proxy.ts` as an optimistic session check only.
- Opened Vault category management to `owner` and `editor` roles, while keeping `/account` owner-only.
- Moved the shared profile bootstrap logic out of the Vault entry flow so `/profile` and future author surfaces can reuse the same profile source of truth.
- Updated the local `typecheck` script to run `next typegen` before `tsc`, so route-aware Next.js types no longer break standalone type validation.
- Cached the dashboard Drizzle/Postgres client across local HMR reloads so simple Supabase allowlist queries no longer churn connections and hit statement timeouts during `next dev`.
- Dedupe dashboard session resolution per request with React `cache()` while keeping the DB-backed authorization check outside the persistent Next.js cache.
- Reworked the dashboard home so quick actions are role-aware and the start page surfaces profile completeness plus current Vault activity.
- Isolated Vault edit drafts per entry so reopening one entry no longer leaks another entry's metadata or editor content into the shared markdown-editor session.
- Updated the Vault category select to keep showing the human label instead of the raw category UUID after selection.
- Allowed `manifest.json` and generated app icons to bypass the dashboard auth proxy so browsers no longer parse redirected HTML as a broken manifest.
- Replaced repeated dashboard modal wiring with shared `@bubbles/ui` `FormDialog` and `StagedConfirmDialog` shells.
- Replaced raw HTML table markup in the main dashboard management screens with the shared `@bubbles/ui/components/management-table` shell built on the shadcn CLI-installed table primitive.
- Replaced the custom Vault entry list footer with the shared
  `@bubbles/ui/components/pagination` component.
- Opened the dashboard shell width on desktop and aligned it with the larger shared `@bubbles/ui` typography baseline so pages no longer sit inside such a narrow central rail.
- Raised the dashboard screen-local typography, table density, and preview width so the larger desktop layout now reads visibly bigger instead of being pulled back down by local `text-xs` and `text-sm` overrides.
- Limited the temporary `Einträge` sidebar draft affordance to one create item plus one edit item, keeping the nav compact while preserving the current active draft route.
- Moved the fullscreen editor preview onto an independent `/vault/preview/...` route so opening a preview tab no longer looks like another edit route in the sidebar.
- Changed the sidebar draft affordance so `Einträge` stays a plain link while open draft links live inside a separate `Entwürfe` collapsible.
- Added a confirmation step before the sidebar draft action discards local editor state.
- Increased the row-action icon buttons in the Vault entry and category tables again so expand, edit, preview, and delete controls are much easier to hit.
- Replaced the sidebar draft discard browser alert with the shared staged destructive confirmation dialog pattern.
- Removed a few low-signal dashboard wrappers and redundant layout classes in the shell, category tree, and profile edit form while keeping broader structural refactors out of scope.
- Removed the unnecessary horizontal overflow in the Vault entry list on large screens by dropping the forced table min-width and only keeping no-wrap on the action and timestamp columns.
- The Vault entry list now suppresses the shared table wrapper's horizontal overflow rail on desktop locally, instead of trying to solve that macOS scrollbar behavior through broader shared table changes.
- The local entry-list overflow fallback now stays active through tablet widths and only hides the rail again on larger desktop layouts.
- Replaced remaining browser-default `title` tooltips in dashboard management actions with the shared tooltip component, especially in category actions and disabled owner-only account controls.
- Switched the Vault entry list preview action onto the dashboard-local `/vault/preview/[id]` route, so the middle row action no longer stays disabled when no separate public Vault app URL is configured.
- Tightened the Vault entry description tooltip trigger to the truncated text itself, so the tooltip no longer appears anchored to the far edge of the whole table cell.
- Reworked Vault draft routing so create/edit screens now replace one shared active draft slot per mode instead of leaving stale per-entry edit drafts in localStorage, and warn before another unsaved authoring session is replaced.
- Narrowed the draft-replace warning to same-mode collisions only, so an active `Neuer Eintrag` draft no longer blocks opening an unrelated `Eintrag bearbeiten` route.
- Restored the replace-or-continue prompt for repeated `Neuer Eintrag` navigation when a create draft already exists, so the current draft is no longer resumed silently.
- Made the draft-dismiss action in the sidebar permanently visible with clearer contrast, instead of hiding it behind a hard-to-read hover-only icon state.
- Switched the draft-dismiss `X` away from the destructive red tint and onto the same readable text color as the surrounding draft label, so it stays visible on mauve active states as well.
- Let indented draft links use the full available subnav width and reserve space for the dismiss action, which removes the cramped overlapping draft chips inside the `Entwürfe` section.
- Tightened the `Entwürfe` draft nav polish again so nested draft pills no longer clip their right-side corners and the trailing dismiss `X` keeps a neutral transparent surface with clearer text contrast instead of picking up a mauve hover fill.
- Reworked the nested `Entwürfe` dismiss action to follow the more stable sub-item-scoped hover pattern already used in the Novari topic sidebar, so moving around the item edge no longer bleeds the wrong `X` color into neighboring drafts.
- The create-draft sidebar link now resumes the existing draft explicitly, instead of accidentally triggering the "Neu beginnen" guard that should only belong to the normal `Neuer Eintrag` flow.
- Updated dashboard selects to keep showing editorial labels after selection, including category, access-role, and filter selects that previously fell back to raw IDs or internal values.
- Restored the Vault entry description to its own line below the title while keeping the tooltip anchored to the truncated description text itself.

### Documentation

- Rewrote the app README so it documents the monorepo workflow, current scaffold state, and local quality checks.
- Added an app-local changelog for future dashboard-specific changes.
