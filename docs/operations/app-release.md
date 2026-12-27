# Releasing the five Next.js apps

Each app has its own Vercel project. Check the Git connection, release branch, root directory and access to shared workspaces on each project before promoting a build. Use the Bun lockfile at the repository root and the [supported Node and Bun versions](../../package.json). A successful preview of one project says nothing about the other four.

| App                                                       | Root directory          | Intended production host           | Setup                                                                                                                                                                         |
| --------------------------------------------------------- | ----------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Website](../../apps/website/README.md)                   | `apps/website`          | `mrbubbles-src.dev`                | Check the existing portfolio domain and its `www` redirect. Keep the current site serving until the replacement passes review.                                                |
| [Dashboard](../../apps/dashboard/README.md)               | `apps/dashboard`        | `dashboard.mrbubbles-src.dev`      | Provision separately. Use the [environment template](../../apps/dashboard/.env.example) and [GitHub access guide](../../apps/dashboard/docs/development/github-access.md).    |
| [The Coding Vault](../../apps/the-coding-vault/README.md) | `apps/the-coding-vault` | `thecodingvault.mrbubbles-src.dev` | Set `NEXT_PUBLIC_APP_URL`, `VAULT_CONTENT_ENABLED=1` and the server-side `DATABASE_URL` for the [public reader](../../apps/dashboard/docs/development/vault-environments.md). |
| [TeacherBuddy](../../apps/teacherbuddy/README.md)         | `apps/teacherbuddy`     | `teacherbuddy.mrbubbles-src.dev`   | Check `NEXT_PUBLIC_SITE_URL` against the HTTPS origin.                                                                                                                        |
| [It Counts](../../apps/it-counts/README.md)               | `apps/it-counts`        | `it-counts.mrbubbles-src.dev`      | The default site URL uses this host. Override `NEXT_PUBLIC_SITE_URL` for a different origin.                                                                                  |

## Before switching traffic

1. Set `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Dashboard project before the build. The callback validates these during prerendering. For local checks, use an ignored app-specific environment file. Build the release commit from a clean checkout with `bun install --frozen-lockfile` and `bun run build`. Verify required CI checks and each project’s own build. Review the [app notices](../contracts/app-notices.md) against the services actually enabled. Check privacy and legal links from each app in both languages.
2. Configure the Dashboard’s HTTPS origin in `NEXT_PUBLIC_APP_URL` and allow that origin plus `/auth/callback` in Supabase. Keep OAuth and API URLs free of language prefixes. Check session cookie scope across sibling hosts, the signed-in owner, a signed-out request and logout. Test access before enabling publication. Leave the local ChatGPT integration off on Vercel. [Owner API access](../../apps/dashboard/docs/development/project-texts.md) is optional and requires separate production credentials.
3. Review the [database targets](../contracts/application-data.md). Preview builds and local production builds cannot validate the production data flow. Check publication separately on the intended production target. Development rows and uploads stay in development.
4. Pair the [Dashboard and Website](../../apps/dashboard/docs/development/website-projects.md) with `WEBSITE_PROJECTS_ENABLED=1` on both, the peer HTTPS origins in `WEBSITE_ORIGIN` and `DASHBOARD_ORIGIN`, and the same server-only `WEBSITE_SYNC_SECRET` of at least 32 characters. Use a fresh secret for production. Match the Cloudinary cloud on both sides. Check [homepage defaults and empty sections](../../apps/website/docs/contracts/dashboard-content.md) before publishing any real content.
5. Review the [public profile](../../apps/website/docs/contracts/public-profile.md). Enable `WEBSITE_INDEXING_ENABLED=true` only for an approved public release, at build and runtime. Verify the sitemap, robots, Markdown responses and both email signature images at `/srcicon.png` and `/logo-og.png`.

## Check each release

Before switching domains, request `/de` and `/en` on each deployed build. Check the content type as well as the status. Vercel can serve a static `index.md` before the dynamic home page at the same path. TeacherBuddy, The Coding Vault and It Counts use `guide.md` instead. Verify both languages again after promotion. Run this from the repository root with each app’s public origin.

```sh
APP_GUIDE_ORIGIN=https://teacherbuddy.mrbubbles-src.dev node --test scripts/check-app-guides.mjs
```

- For the Dashboard and future invite-only apps such as the recipe library, verify `noindex` on the public sign-in response. Keep `/llms.txt` to a privacy notice with no data or account links and omit sitemaps. Test anonymous access separately. Search directives do not enforce access control.
- Open a deep link under `/de` and `/en` on a phone and a desktop. Try a legacy URL with a query and a fragment. A language change keeps the selected tool or post. Check the page language, labels, dates, forms, navigation, legal links and [social image](../../packages/social-cards/README.md).
- Check a local class in TeacherBuddy and an activity in It Counts in both languages on the same origin. Use disposable test data. These records live in the browser. A new hostname has separate storage.
- Check a published Vault post with a link crawler. Its title and description come from the article in the author's language. Verify that an unpublished slug reveals no post metadata and its image returns 404. Dashboard links always use generic public copy.
- Retain the previous deployment and configuration for each app. If a release fails, restore the affected deployment and its matching configuration. Handle database changes with their own reviewed [migration plans](../../apps/dashboard/docs/development/database-migrations.md).
