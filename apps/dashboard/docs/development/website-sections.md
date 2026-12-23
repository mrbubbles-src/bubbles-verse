# Website career and mascots

These owner-only editors use the [same environment and publishing settings](website-projects.md#runtime-setup) as projects. Both require the Dashboard connection. No AI or personal OpenAI account is involved.

## Editing

- **Website → Werdegang** at `/website/career` supports **Beruf oder Ausbildung** with up to 12 roles and **Persönliche Station** without an employer. A role can include a start, an optional end and a default expanded state. Use `YYYY` or `MM.YYYY`. The time label shown on the collapsed row is translated separately.
- **Website → Maskottchen** at `/website/mascots` manages the name, picture, quote and story. Choosing a picture uploads it immediately to the environment's Cloudinary folder under `website/mascots`. The delivery URL is public even for a draft. Removing a reference keeps the original file.
- Switch between **Deutsch** and **Englisch** to edit the translated fields. Lower order numbers appear first with the stable ID breaking ties. The first public mascot is selected by default. Names can change without breaking direct links.
- Save a draft before publishing. Both translations must be complete to publish. A newer draft leaves the old publication visible. **Von Website nehmen** keeps the draft. A conflict leaves the local inputs intact. Keep a copy of unsaved text before reloading a newer revision.

## Publication

`POST /api/website/sections` accepts a validated action and section. Updates require the current ID and revision. The server verifies the environment, origin, active owner session and binding. A successful publish or withdrawal triggers the [shared Website refresh](../../../website/docs/contracts/dashboard-content.md). Retry a failed notification with **Website aktualisieren**.

Projects may reference a published mascot by ID. Publishing a project locks the referenced mascot for reading while checking copy lengths. A rename checks all linked publications. A withdrawal requires removing the reference from every linked publication first. Unpublished projects must revalidate their references on publication.

## Database

[0012](../../drizzle/0012_website_career_and_mascots.sql) adds `career` and `mascots` to both Website schemas with separate draft and published snapshots. Development and production start independently. A migration does not copy local examples into production. Run the [history check](database-migrations.md), [grants check](../../__tests__/drizzle/website-sections.sql) and [transactional scenario](../../__tests__/drizzle/website-section-scenario.sql). The Website reader can see only the ID and published snapshot for visible entries.

For recovery, pause writes and preserve all versions and media. Restore a compatible Dashboard and Website together. Prefer a corrective migration. Before isolating either table, check for new entries, changes, dependencies and linked projects. Preserve both migration logs.
