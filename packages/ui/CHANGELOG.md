# Changelog

All notable changes to `@bubbles/ui` are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Added `BubblesAppHeader` and `BubblesBreadcrumbs`, with mobile actions below the `md` breakpoint and a separate desktop action slot.

- Package README, `documentation/`, and this changelog.
- Shared `@bubbles/ui/fonts` export for Montserrat, Poppins, and Fira Code via `next/font/google`.

### Changed

- Richer README and `documentation/overview.md` (layering, conventions, anti-patterns).
- `globals.css` typography defaults now read shared heading, body, and code font variables.

### Fixed

- Render unlinked ancestor breadcrumbs as plain text and mark the final segment as the current page.

- Use the workspace ESLint and TypeScript configuration packages in UI checks.
