# Website projects

Open **Website → Projekte** at `/website/project-texts` as the owner. The route keeps the original text-tool URL. When the feed is disabled, it opens the tab-only tool. No AI account is required.

## Editing

1. Open a row or choose **Neues Projekt**. The preview follows the selected language and placement. Live and GitHub links are optional and independent. Use HTTPS for both.
2. Enter both the long and short text in each language. Choose a [published mascot](website-sections.md) to render and link `{mascot}`. [Orbit](project-texts.md) can suggest text on request. Only chosen fields go into the draft.
3. Choose an optional JPEG, PNG or WebP of up to 4 MiB and 24 megapixels. Selection immediately sends it to Cloudinary. Add alternative text in both languages before publishing new uploads. Removing an image only detaches its URL. Anyone with a Cloudinary delivery URL can view the image, even while the project is a draft.
4. Save the draft, then explicitly publish both languages together. A draft can be incomplete. A published slot from 1 to 4 can belong to only one project. Use **Anordnen** in the list to free a slot or exchange two published projects.
5. **Von Website nehmen** removes the published snapshot and keeps the draft. Confirm the target site in the dialog. If the Website cannot refresh, retry **Website aktualisieren** without publishing twice.

## Publishing a new order

Use **Anordnen** for published projects or for a list of at least two mascots or career entries. Drag a handle, use its arrow keys, Home or End, or press the up and down buttons. Each group starts at one. Drag a project onto one in the other group to swap them, even with four pinned projects. Drop in a free slot to move it without replacing another project. The arrow menu offers the same choices by keyboard. **Abbrechen** discards all local moves.

**Reihenfolge veröffentlichen** sends only the IDs and revisions of the published entries to the owner-only `POST /api/website/order`. One transaction checks the whole list, temporarily frees any moving pins and updates only placements and revision metadata. A pending group change in a draft remains pending. A stale list returns 409. Reload before retrying. The Website refresh runs once after a successful change. The existing schemas and roles apply.

## Runtime setup

Configure [Dashboard](../../.env.example) and [Website](../../../website/.env.example) separately. Use the same random server-only `WEBSITE_SYNC_SECRET` of at least 32 characters within a pair. Generate a new one per environment. Never prefix it with `NEXT_PUBLIC_`.

| Setting                           | Dashboard                                           | Website                                                 |
| --------------------------------- | --------------------------------------------------- | ------------------------------------------------------- |
| `WEBSITE_PROJECTS_ENABLED`        | `1`                                                 | `1`                                                     |
| Peer origin for local development | `WEBSITE_ORIGIN=http://website.mrbubbles.test:3000` | `DASHBOARD_ORIGIN=http://dashboard.mrbubbles.test:3004` |
| Cloudinary                        | Existing cloud name, API key and signing secret     | Same public cloud name only                             |

Use ignored `.env.development.local` files locally. Set `NEXT_PUBLIC_APP_URL` to the exact Dashboard origin. Run `bun run dev` in both apps. The Dashboard uses the Node Next.js CLI for dev, build and start so Turbopack resolves the native decoder. Its Vercel install command uses the frozen Bun lockfile with the hoisted linker, keeping Sharp and its native `@img` packages resolvable even when the traced external module is materialized in a Function bundle rather than linked into Bun’s isolated store. This is specific to the Dashboard deployment, not a change to the monorepo’s local installation. When releasing, build without the previous cache and verify an authenticated project and mascot image upload; a successful build alone does not test the deployed decoder. Website requests never require a Dashboard login or a database password.

Only a local development server on the configured host or Vercel Production can use the integration. Production needs full HTTPS origins, no trailing slash, and its own secrets. Previews never query the live tables. The Dashboard authenticates the owner and checks the current GitHub binding before each database write. The browser cannot supply a schema, upload folder, callback URL or invalidation tag.

## Database and publication

[0008](../../drizzle/0008_separate_website_projects.sql) creates `website_dev.projects` and `website_prod.projects` in one Supabase database. Check both using the Table Editor's schema selector and [SQL assertions](../../__tests__/drizzle/website-projects.sql). Each schema has an independent reader and writer, selected with `SET LOCAL ROLE`. The writer cannot delete rows. The reader can see only IDs and published projections. RLS and grants prevent cross-schema access by these roles. Privileged database administration remains shared.

The protected API uses optimistic revisions. A conflicting save returns a conflict without discarding the local text. Publication copies the saved draft and increments its revision atomically. The Website reads projects, mascots and career entries for one language in a single consistent snapshot. The server request uses the shared bearer credential. A separate POST invalidates its fixed cache tag after commit. See [the Website contract](../../../website/docs/contracts/dashboard-content.md).

Development uploads use `bubbles-verse/development/website/projects`. Production uses `bubbles-verse/production/website/projects`. The [Cloudinary package](../../../../packages/cloudinary/README.md) retains the original EditorJS path.

## Release and recovery

Production starts empty. Before enabling the production Website feed, populate and review production separately through its Dashboard. Development publication never promotes records. Check both languages, cover origins, slot assignments, HTML and Markdown. A deliberately empty feed hides the section.

On failure, stop writes and preserve the tables. Restore the last compatible application version or fix the pairing. Hosted builds hide the editorial sections when the feed is disabled. Local development without the feed uses the bundled examples. To retire these schemas, check for dependants and stored records, revoke the scoped grants and archive populated schemas. Never clear shared Supabase or Cloudinary data as a reset.
