# Changelog

All notable cross-repo changes belong here. App- or package-only changes belong in that workspace's own `CHANGELOG.md`.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

- Switch directly between light and dark in all five apps. Warm the translated page shell on intent and keep the current reading position. Center the shared footer on narrow screens.

- Open another Bubbles-Verse app in a new tab from the header. Keep the current language and show compact hints below the controls. The Website still links to the apps through Projects.

- Use consistent small corners across apps. Keep icons unframed and preserve intentional circles for avatars, indicators and illustrations.

- Remove the retired portfolio archive and keep its original MIT notice with the current website.

- Exclude Next.js development server state from Turbo build archives so restoring a production build leaves local dev sessions intact.

- Define the [repository license scope](LICENSE-SCOPE.md): PolyForm Noncommercial 1.0.0 for original software, excluded branding and personal assets, and preserved third-party and earlier MIT rights.

- Keep four reviewed Dashboard policy findings visible in React Doctor. Only the exact [reviewed migrations and diagnostics](docs/development/react-doctor.md#reviewed-dashboard-policies) are accepted.
- Give all five apps German and English page URLs, language controls and localized link previews. Keep local data and authored posts when switching. Add a [release checklist](docs/operations/app-release.md) for the separate deployments.

- Refresh the [product](PRODUCT.md) and [design](DESIGN.md) guidance. Add a [repository mascot skill](.agents/skills/bubbles-verse-mascots/SKILL.md) for consistent figures, wordmarks and icons.

- Generate local [link previews](packages/social-cards/README.md) for all five apps. Cache prepared artwork with each Next build.

- Give all five active apps the same footer, one legal notice and direct links to bilingual privacy information for each app. Document the [pre-release review](docs/contracts/app-notices.md).

- Separate the Coding Vault and Blog by app and environment. The Dashboard edits the selected Vault, the public app reads its published articles and only production publications activate public author cards.

- Define [separate app schemas for development and production](docs/contracts/application-data.md) and connect Dashboard publishing to the Website. Share the signed Cloudinary upload code with the existing Markdown editor.

- Added `@bubbles/ai-ui` for reusable model, reasoning and local ChatGPT controls. Apps retain their own access and billing policies.
- Integrated the new `website` workspace and retained `apps/portfolio_old` outside the active graph.
- Refreshed shared tooling dependencies and fixed advisories in the active lockfile.

### Added

- Added [optional serial and limited test and build commands](docs/development/tooling.md#running-checks-locally) for smaller or busy machines.
- Added `@bubbles/website-content` so the Dashboard and public Website measure both project descriptions with the same rules.
- Added separate file length and Prettier checks for pull requests using the same pinned revision of `mrbubbles-src/ci-checks` as the local Bun scripts.
- Added pinned React Doctor scans for the Bun workspace graph and pull requests, with local reporting and checks for skipped workspaces, partial reports and incomplete comparisons.
- Added root Bun install hardening with a 3-day minimum package release age.
- Documented the root-only dependency workflow with Bun workspace filters.
- Documented the per-app Next.js codemod workflow for Bun workspaces.
- Added a root Bun catalog for shared Next.js and React framework versions.
- Added named Bun catalogs for shared tooling and testing dependencies.
- Added named Bun catalogs for shared database, icon, and Editor.js dependencies.
- Added a named Bun catalog for shared Markdown and syntax-highlighting dependencies.
- Added named Bun catalogs for forms, validation, UI runtime, Supabase, Cloudinary, email, PDF, Node types, and app-runtime dependencies.

### Changed

- Track the public Cloudinary CDN mode in Turbo builds and development for Dashboard and Coding Vault.

- Migrated workspace type checks to TypeScript 7, linting to ESLint 10 and tests to Vitest 5 with jsdom 31. Node types follow the pinned Node 24 runtime.
- Updated application dependencies including Postgres.js 4, Motion 15, TanStack Table 9, Supabase SSR 0.12 and entities 9.

- Updated the project runtime pins to the security releases Bun 1.4.5 and Node.js 24.24.0.
- Updated Next.js workspace dependencies to `16.5.0` and React workspace dependencies to `19.3.1`.

## [1.0.1] - 2026-04-17

### Changed

- Updated active BMAD implementation stories to require `AGENTS.md` compliance and to prefer clean reuse of working code from `portal-ref` and `lms-ref` when relevant.
- Added a root `bun run test` Turbo entrypoint and aligned serializer test docs around the new monorepo test flow.
- Added a repo-level remediation plan for the shared markdown packages, covering the editor preview regression, `FormBeispiel` removal, and follow-up renderer hardening work.
- Added a repo-root working manifest for the shared markdown packages so future implementation decisions keep the agreed reference-parity and package-reusability constraints intact.
- Tightened the repo-root markdown packages manifest with explicit feature-complete areas, remaining follow-up work, and a rule to verify markdown-package changes against references, repo standards, and official documentation.
- Updated the markdown-packages manifest to record completed Phase-1 work and refocus the remaining roadmap on real app integration, slug standardization, and later repo-alignment follow-up.
- Updated the markdown-packages manifest again after Phase 2, recording the first real markdown-package integration pass, package-default metadata form usage, and the first Cloudinary route verification.

### Removed

## [1.0.0] - 2026-04-09

### Added

- Added `it-counts`, `@bubbles/theme`, and `@bubbles/footer` to the root architecture, onboarding, tooling, and generated repo-overview docs.
- Initial package scaffold for `@bubbles/eslint-config`, `@bubbles/typescript-config`, `@bubbles/ui`, `@bubbles/theme`, and `@bubbles/footer`.
- Initial package scaffold for `@bubbles/markdown-editor`, `@bubbles/markdown-renderer`, and `the-coding-vault`.

### Changed

- Refreshed the root monorepo documentation to reflect the current 4-app / 5-package workspace graph.
