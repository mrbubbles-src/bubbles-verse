# Homepage copy, career and mascots

These owner-only editors use the [same environment and publishing settings](website-projects.md#runtime-setup) as projects. All require the Dashboard connection. Manual editing is always available. The [translation panel](project-texts.md) is optional and available only to the configured AI owner.

## Career preview

Select a symbol directly. The station list and preview use the Website’s briefcase, rocket, graduation cap and personal milestone icons. Select a role by title and period to edit its translation. The role order and removal controls still act on both languages. Shortcuts connect the fields and preview on small screens.

The preview opens the organization to show its roles. Each role starts in its configured state. It uses the same allowed Markdown elements, HTTPS link checks and month calculation as the Website. Formatting and widths follow the Dashboard. Nothing is published by switching the preview.

## Editing

- **Website → Startseitentexte** at `/website/texts` edits the greeting, introduction, city and country under the photo, and Bubbles-Verse preface. This never updates the legal address. The first draft starts from [shared defaults](../../../../packages/website-content/src/home-copy.ts). **Standardtexte wiederherstellen** withdraws the published copy and retains the draft. The family preface appears with the first published mascot.
- **Website → Werdegang** at `/website/career` supports **Beruf oder Ausbildung** with up to 12 roles and **Persönliche Station** without an employer. A role can include a start, an optional end and a default expanded state. Use `YYYY` or `MM.YYYY`. The time label shown on the collapsed row is translated separately. **Aktuelle Station hervorheben** colors the icon. It does not expand or reorder a station. For separate education and job entries at the same organization, add two stations and select different markers.
- **Website → Maskottchen** at `/website/mascots` manages the name, picture, localized image description (up to 240 characters), quote and story. Older images fall back to their name. Roll out the Website reader before publishing records with the new optional field. Choosing a picture uploads it immediately to the environment's Cloudinary folder under `website/mascots`. The delivery URL is public even for a draft. Removing a reference keeps the original file.
- Switch between **Deutsch** and **Englisch** to edit the translated fields. Lower order numbers appear first with the stable ID breaking ties. The first public mascot is selected by default. Renaming changes the public name fragment. Existing ID links still work and internal references keep using IDs.
- Save a draft before publishing. Both translations must be complete to publish. A newer draft leaves the old publication visible. **Von Website nehmen** keeps the draft. A conflict leaves the local inputs intact. Keep a copy of unsaved text before reloading a newer revision.

## Publication

`POST /api/website/sections` accepts a validated action and section. Updates require the current ID and revision. The server verifies the environment, origin, active owner session and binding. A successful publish or withdrawal triggers the [shared Website refresh](../../../website/docs/contracts/dashboard-content.md). Retry a failed notification with **Website aktualisieren**.

Within a station, **Anordnen** lets you drag roles or use the keyboard. **Fertig** returns to the selected role. Both languages move together in the draft. Save and publish the station as usual.

Use [Anordnen](website-projects.md#publishing-a-new-order) in either published list to move entries together. The ordering controls start at one, even for older records with gaps.

Projects may reference a published mascot by ID. Publishing a project locks the referenced mascot for reading while checking copy lengths. A rename checks all linked publications. A withdrawal requires removing the reference from every linked publication first. Unpublished projects must revalidate their references on publication.

## Database

[0012](../../drizzle/0012_website_career_and_mascots.sql) adds `career` and `mascots` to both Website schemas with separate draft and published snapshots. Development and production start independently. A migration does not copy local examples into production. Run the [history check](database-migrations.md), [grants check](../../__tests__/drizzle/website-sections.sql) and [transactional scenario](../../__tests__/drizzle/website-section-scenario.sql). The Website reader can see only the ID and published snapshot for visible entries.

[0013](../../drizzle/0013_website_home_texts.sql) adds a single bilingual row per Website schema in `texts` (ID `home`). The [transactional check](../../__tests__/drizzle/website-home-texts.sql) covers permissions and publishing. Apply the migration before updating the Dashboard. Deploy the Website reader that accepts the optional field before publishing any text.

For recovery, pause writes and preserve all versions and media. Restore a compatible Dashboard and Website together. Prefer a corrective migration. Before isolating a table, check for new entries, changes, dependencies and linked projects. Preserve both migration logs.
