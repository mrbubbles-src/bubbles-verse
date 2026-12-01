# Changelog

All notable changes to this package will be documented in this file.

## [Unreleased]

### Added

- Added a shared HMR-safe Postgres.js client cache for server-side app
  database transports.

### Fixed

- Cache clients for app keys such as `constructor` and `__proto__`. Hot reloads
  retain existing connections when upgrading from the previous cache format.
