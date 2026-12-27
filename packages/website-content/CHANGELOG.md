# Changelog

## Unreleased

- Include optional localized mascot image descriptions and accept the bundled Shellby image.

- Expose the existing HTTPS and GitHub link check separately from the project schemas.

- Share bilingual homepage defaults and limits. Validate all published fields. Older records without city and country keep the default caption.

- Add localized career and mascot contracts and validate all three published lists together. Resolve mascot references against published records.

- Share the career duration formatter and allowed Markdown elements between the public Website and Dashboard preview.

- Resolve the project environment through `@bubbles/database-access/environment` while retaining the explicit Website publishing switch.

- Validate bilingual drafts, public projections, links and environment-specific media. Authenticate server-to-server reads and cache invalidation.
- Shared the Website's project description limits and grapheme counting with the Dashboard.
