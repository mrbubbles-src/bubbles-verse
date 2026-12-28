# Changelog

All notable changes to this package will be documented in this file.

## [Unreleased]

- Accept per-app connection caps and time limits for pool waits, queries and cancellation. Existing client defaults stay unchanged.

- Use Postgres.js 4 with v3 parameter inference to preserve date and timestamp behavior for existing data.

### Added

- Expose `applicationStage` through `@bubbles/database-access/environment` for explicit local and Vercel production targets.

- Added a shared HMR-safe Postgres.js client cache for server-side app database transports.

### Fixed

- Cache clients for app keys such as `constructor` and `__proto__`. Hot reloads retain existing connections when upgrading from the previous cache format.
