# @bubbles/website-content

The [Dashboard editor](../../apps/dashboard/docs/development/project-texts.md) and [Website](../../apps/website/docs/contracts/dashboard-content.md) share the pure `@bubbles/website-content/project-copy` module.

`projectDescriptionLimits` sets 111 visible characters for `featuredDescription` and 47 for `shortDescription` in either language. `measureProjectCopy(field, template, mascotName)` expands `{mascot}` and counts grapheme clusters with `Intl.Segmenter`. It returns the displayed `text`, `length`, `limit` and `valid`. Whitespace-only and overlong descriptions are invalid. The caller supplies the name or its fallback.

Run `bun run test --run` in this workspace to check both limits, combined Unicode characters and mascot expansion.
