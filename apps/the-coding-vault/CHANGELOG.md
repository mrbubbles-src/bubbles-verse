# Changelog

All notable changes to The Coding Vault are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

- Keep draft identifiers, titles, slugs and ordering out of guest editor responses. Verify the current legacy account and guest category eligibility when accepting submissions.
- Save legacy guest submissions with a separate slug on collision so responses do not disclose reserved draft paths.
- Check the database login and effective grants of the public Vault reader with `bun run db:check:reader dev` or `prod`.
- Disable legacy image uploads in reader and fallback modes. In isolated legacy installations, require a same-origin request and a current moderator or superadmin role before processing public images.
- Run the public reader in Frankfurt with a bounded connection pool. Propagate database failures and keep each read tied to current publications.
- Show the home page and primary navigation while published categories load. Switch between light and dark in one click.

- Keep the German and English home pages separate from the static Markdown guides. Existing guide links redirect to `guide.md`.

- Align nested post links with the outer edge of the sidebar. Run theme initialization before the first paint and avoid a duplicate executable script on client remounts.

- Use the shared sidebar and group published posts under their parent. Support the configured local Vault port. Hide empty groups and sync the sidebar when readers return to All posts after a publication or withdrawal. Keep the list visible without JavaScript.

- Keep the library, articles and loading states in the same reading column. Match the alert, code and author presentation across older articles and editor content.

- Reserve space for the article from the first paint. Replace the growing terminal log with one localized status line. Explain how to open articles if JavaScript is off.
- Translate the public and legacy admin interface, redirects, dates and previews into German and English.

- Show the same Vaulty illustration and signature in older alert blocks and the editor preview.

- Use the shared footer with the Vault privacy notice on the public and legacy admin layouts.

### Added

- Show the published articles by category on the library page. Open links containing spaces or accented characters without showing a 404 under a valid title.
- Advertise both Vault languages and current published articles through robots.txt and a request-time sitemap.

- Show Vaulty in link previews and check publication before sharing a specific article title and description.

- Link to the library from the home page and two public Markdown guides.

- Read published Dashboard articles through environment-specific, read-only roles. Support nested article paths and keep drafts and withdrawn articles out of the navigation.

### Fixed

- Wrap long entry headings and sidebar links on narrow screens. Scroll wide tables independently and close the mobile drawer on navigation.

- Reuse shared images and checklists in older articles, make author profiles keyboard accessible and refresh sidebar account details after tab changes. Validate the public metadata origin.
- Make error reports optional, share both retry screens and omit free-form details from Discord notifications. Show success only after confirmed delivery.
- Use the verified session when saving Vault entries. Validate EditorJS data, omit debug queries and limit public navigation to published entries.
- Use the shared Cloudinary CDN unless a dedicated distribution is explicitly enabled at build time.
- Keep server authentication out of the browser bundle. Both menus now return home only after a successful logout. Removed an unrelated database identity query from public category reads.

- Removed login debug output, raw authentication errors and unused cookie actions. Public registration uses the guest role defined by the database.

### Changed

- Let browsers reuse the public SVG tab icon for one hour across page changes in production.

- Reuse the shared browser breakpoint hook.
- Updated Vaulty's artwork across the home page, navigation, loading and error states, app icons and social previews. Collapsed sidebars use a small face icon instead of the full wordmark.
- Keep nested toggle children inside their own disclosure on public article pages.
- Render published article content through the data-only Markdown renderer. Legacy code samples retain literal braces and quotes, and nested checklist links use the same URL validation as ordinary links.

- Restricted article embeds to the configured external players and retained links to existing GitHub Gists.

- Switched public Vault entry pages from `next-mdx-remote-client` to `@bubbles/markdown-renderer` `<MdxRenderer>`, imported the shared `renderer.css`, and removed local Shiki token duplication from `app/globals.css`.
- Refreshed the Next.js toolchain with the official `@next/codemod` upgrade flow and reinstalled `next`, `@next/mdx`, and `eslint-config-next` on the current 16.2.3 line.

### Documentation

- README and `docs/overview.md` expanded (Drizzle workflow, env, content/auth troubleshooting, renderer-package migration notes).
