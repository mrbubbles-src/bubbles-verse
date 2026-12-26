# @bubbles/website-content

The [Dashboard editor](../../apps/dashboard/docs/development/project-texts.md) and [Website](../../apps/website/docs/contracts/dashboard-content.md) share the pure `@bubbles/website-content/project-copy` module.

`projectDescriptionLimits` sets 111 visible characters for `featuredDescription` and 47 for `shortDescription` in either language. `measureProjectCopy(field, template, mascotName)` expands `{mascot}` and counts grapheme clusters with `Intl.Segmenter`. It returns the displayed `text`, `length`, `limit` and `valid`. Whitespace-only and overlong descriptions are invalid. The caller supplies the name or its fallback.

The `/projects` entrypoint validates bilingual drafts separately from publication. It limits pins to slots 1 through 4, keeps image, links and mascot references optional and projects only one locale at a time. New Cloudinary covers must match the configured cloud and environment folder.

The `/career-presentation` entry supplies the month formatter and Markdown element list shared by the Website and its editor preview. Only use the duration formatter with complete, validated role dates.

Client components can import `webDestination` from `@bubbles/website-content/web-destination` to check a link without loading the publication schemas. The `/projects` entry point re-exports the same function.

The `/home-copy` entrypoint defines shared greeting, portrait location, intro and family text defaults and limits. A publication may include a single localized `texts` object. The Website uses the defaults if it is absent.

The `/sections` entrypoint validates [career entries and mascots](../../apps/dashboard/docs/development/website-sections.md). `sectionIssue` checks both translations before publication. `parsePublication` accepts one stage and locale, rejects internal fields, duplicate IDs, broken mascot references and incorrect media paths. Project copy checks use published mascot names supplied by the editor.

The server-only `/sync` entrypoint requires `WEBSITE_PROJECTS_ENABLED=1` and a supported [server environment](../database-access/README.md). It checks the shared bearer credential and target origin, and refuses redirects. The [Dashboard setup](../../apps/dashboard/docs/development/website-projects.md) describes the two server configurations.

Run `bun run test --run` in this workspace to check description limits, Unicode characters, role periods, translations and publication boundaries.
