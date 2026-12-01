# Changelog

All notable changes to this package will be documented in this file.

## [Unreleased]

### Added

- Added shared Supabase auth cookie options and optimistic session-cookie
  helpers for Bubblesverse apps.

### Fixed

- Limit automatic cookie sharing to direct subdomains of the owned app domains.
- Recognize whole and numbered session cookies in the proxy, excluding PKCE verifier cookies.
