# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Switch languages in the current document and keep one animated globe in the header across screen sizes.

- Keep the German and English home pages separate from the static Markdown guides. Existing guide links redirect to `guide.md`.

- Bring back short tool descriptions and remove the extra source link. Drop class, student and quiz files onto the corresponding import fields.

- Align class tools and their loading states with the page header. Keep one class picker and adapt the tool controls to the space beside the sidebar.

- Show class, roster and quiz file examples on demand. Keep replacement and immediate save notices connected to the file inputs.

- Show one localized action per tool on the home page. Keep the full instructions in the page help.

- Check roster names and class sizes after submissions, quiz selection after a second creation and the IDs of drawn students in tests.
- Run pure library tests without jsdom or browser mocks.
- Wait for store hydration in the reducer tests so they can start as soon as local state is ready.

- Link to public Markdown summaries of the classroom tools in both languages and identify the home page heading.

- Localize all seven classroom tools, their help panels and link previews in German and English.

### Changed

- Fit loading cards to narrow screens and announce the wait in the selected language. Without JavaScript, explain the tools and local storage.

- Let browsers reuse the public SVG tab icon for one hour across page changes in production.

- Remove the retired local stylesheet and both unused sidebar components. The app shell uses the shared navigation and styles.

- Generate public Buddy previews for all six classroom tools and the home page from local assets.

- Use the shared website footer. Link directly to the classroom privacy notice, keep the hint clear of the footer and move the source link to the dashboard.

- Separated roster updates and shared state helpers from the provider. The store hook, action names and saved class data are unchanged.

### Fixed

- Keep project selections in their own class on desktop and mobile. A group change now moves each student exactly once, and invalid memberships are rejected on save.
- Isolate standalone name draws from class rosters and speed up lookups for students and questions. Guard metadata URLs and script data.
- Keep class, student and quiz imports retryable. Ignore late file reads after switching editors and share confirmation dialogs for deletions.
- Keep the classroom timer on its original deadline across suspended tabs and reloads. Alerts and favorite changes run once, and the timer saves its progress each minute.

## [1.2.0] - 2026-04-17

### Added

- Added a shared `BubblesSidebarLayout` integration path by wiring TeacherBuddy to the new reusable sidebar shell from `@bubbles/ui`.
- Added an app-local UUID helper plus tests so TeacherBuddy no longer depends on `crypto.randomUUID()` existing in every runtime.

### Fixed

- Restored `typecheck` stability by tightening test nullability assertions, adding the missing `class-variance-authority` dependency, and annotating the shared render test helper return type.
- Kept TeacherBuddy on its existing Geist layout fonts and restored `next-themes` as an explicit app dependency after the shared font package work.
- Replaced direct `crypto.randomUUID()` usage across the app with a runtime-safe UUID helper to prevent the current startup crash in unsupported environments.
- Restored the PageInfo help sheet on desktop after fixing the shared `@bubbles/ui` right-side sheet positioning classes.
- Brought the shared header subtitle behavior closer to the standalone TeacherBuddy app so route descriptions remain readable on tighter widths.

### Documentation

- Doc index overhaul under `docs/README.md`; added `metadata-and-seo.md` (OG, sitemap, `page-meta.ts`).
- README: monorepo paths, Turbo filter, standalone clone URL fix (prior release notes).

## [1.1.5] - 2026-02-09

### Added

- Class-aware state foundations: `Classroom` model support, class utilities (`lib/classes.ts`), and class-focused storage/test coverage.
- Shared `ClassSelector` component for class selection across students, generator, play, breakout rooms, and projects.
- Unified quiz editor test coverage for form + import workflows (`components/quizzes/__tests__/quiz-editor-form.test.tsx`).
- Shared select wrapper tests for popup alignment defaults (`components/ui/__tests__/select.test.tsx`).

### Changed

- Student workflow expanded to class-first management: create/select classes, import full class rosters, and manage students in the active class.
- Generator, quiz play, breakout groups, and project lists now run with active-class scoping.
- Quiz editing/import flow consolidated into `QuizEditorForm`; legacy `quiz-import-card` removed.
- Quiz question list card behavior refined for better overflow/height handling.
- Shared `SelectContent` now defaults to popper-style content-fit behavior and supports explicit trigger-aligned positioning via `alignItemWithTrigger={true}` where needed.
- App version updated to `1.1.5` in `package.json`.
- Sidebar version label now reads version dynamically from `package.json` via server layout prop wiring.
- Dependency/version refresh from the `main..HEAD` baseline commits (including `package.json` and `bun.lock` updates from `e9d61c2`).

### Tests

- Expanded reducer/storage/type-guard coverage for class-aware persistence and migration paths.
- Added class utility tests (`lib/__tests__/classes.test.ts`) and updated student/reducer expectations.
- Added select alignment behavior tests in `components/ui/__tests__/select.test.tsx`.

### Documentation

- Updated README and project docs for class-scoped workflows and unified quiz editing/import.
- Updated component docs to describe select popup auto-sizing defaults and trigger-alignment override.

## [1.1.4] - 2026-02-05

### Changed

- Rethought Data Security

### Documentation

- Version bumped to 1.1.4 in `package.json` and sidebar (AppShell).
- Root layout: documented PrivacyNotice, Toaster (sonner), metadata (title template, OG, Twitter), and ld+json WebApplication schema in layout and routes docs.
- Route pages: documented inline `metadata` export and `skeleton` prop pattern for feature components (StudentForm, QuizEditor, QuizPlayCard, GeneratorCard).
- Components: added PrivacyNotice and Toaster to layout section; Toaster (sonner) to UI primitives; sonner to dependencies.
- Structure: added `privacy-notice.tsx`, `robots.ts`, `sitemap.ts`, and Sonner/Toaster in folder structure and key files.
- Routes: updated App Layout and Route Metadata to reflect current layout content and route-level metadata; Route Components updated for skeleton prop usage.

## [1.1.3] - 2026-02-05

### Added

- Metadata and SEO
- Logo to `/` page
- Logo to Footer
- Privacy Notice
- `sitemap.xml` and `robots.txt`
- Privacy Policy and Legal Notice to Footer
- Codeowners file
- Workflow files for GitHub Actions

### Changed

- Root layout metadata now defines app-wide `metadataBase`, Open Graph defaults, and Twitter defaults.
- Shared Open Graph/Twitter metadata now points to the generated `/api/og` endpoint.
- Root dashboard metadata title is explicitly `Dashboard | TeacherBuddy` for title consistency with other pages.
- `lib/page-info.tsx` now consumes shared route metadata from `lib/page-meta.ts`.
- Project docs and README now document metadata and Open Graph patterns, including `NEXT_PUBLIC_SITE_URL`.
- Favicon switched to be aligned with the logo
- Switched Icon in Sidebar Header to be aligned with the logo

## [1.1.2] - 2026-02-05

### Added

- **In-app help**: PageInfoDialog — help button (?) next to the page title in the header opens a modal with a per-page tutorial (what the page does, what to do, what you get). Content is defined in `lib/page-info.tsx`.
- Page metadata and help content in `lib/page-info.tsx` (`PAGE_INFOS`, `PAGE_INFO_BY_PATH`); header title and description are now driven from this data.
- Dialog and Tabs UI components (`components/ui/dialog.tsx`, `components/ui/tabs.tsx`).
- Component tests for PageInfoDialog (`components/utility/__tests__/page-info-dialog.test.tsx`).

### Changed

- App shell and header now use page info for route metadata and pass an `info` prop to Header for PageInfoDialog.
- Project documentation: components (PageInfoDialog, Dialog, Tabs), structure (lib/page-info), routes, testing, getting-started (page-info step), hooks (useIsMobile), README (in-app help).

## [Unreleased]

### Changed

- Migrated TeacherBuddy onto the shared sticky `BubblesSidebarLayout` header so breadcrumbs, timer, theme toggle, and page help live in one persistent top bar.
- Re-grouped sidebar navigation into more purposeful sections and increased shared sidebar readability.
- Switched the app footer over to the shared `@bubbles/footer` package.
- Refined the shared header adoption with a larger sidebar logo, tighter page-info placement beside the description text, and cleaner spacing between timer and theme controls.
- Moved the dashboard page meta block fully beside the sidebar trigger, added a vertical separator between timer utilities and theme toggle, and simplified the hero area by removing the extra card chrome.
- Centered the sidebar logo and dashboard hero content, aligned header controls/separators vertically, and tightened the timer control cluster in the top bar.
- Shortened and re-centered the top-bar utility separator, made collapsed sidebar navigation truly icon-only, and tightened the dashboard hero into a more centered inner content frame.
- Fine-tuned the timer/theme separator position so it visually lines up with the surrounding header controls.
- Matched the right header separator to the shared left-side separator styling so both dividers render consistently.
- Reworked the mobile header actions so theme controls stay in the top row while the timer cluster sits centered below.
- Moved the mobile theme-toggle cluster into the same top row as the breadcrumbs while keeping the timer centered underneath.
- Migrated TeacherBuddy onto the new injected `BubblesAppHeader` API so the shared sidebar layout stays shell-focused while TeacherBuddy keeps its timer/help/theme header behavior app-specific.

## [1.1.1] - 2026-02-05

### Fixed

- Design Fixes
  - Responsiveness of the app
  - Accessibility of the app

### Changed

- Performance Improvements

## [1.1.0] - 2026-02-04

### Added

- QuizTimerCard with audio feedback and volume control
- Quick timer display in sidebar on all pages
- Project lists page with builder, view, and persistence
- Comprehensive test suite using Vitest and React Testing Library
  - 247 tests across 8 test files
  - Unit tests for type guards (`lib/__tests__/type-guards.test.ts`)
  - Unit tests for student utilities (`lib/__tests__/students.test.ts`)
  - Unit tests for storage functions (`lib/__tests__/storage.test.ts`)
  - Hook tests for `useTimer` (`hooks/__tests__/use-timer.test.ts`)
  - Hook tests for `useCopyToClipboard` (`hooks/__tests__/use-copy-to-clipboard.test.ts`)
  - Integration tests for app reducer (`context/__tests__/app-reducer.test.ts`)
  - Component tests for `StudentForm` and `QuizSelector`
- Test configuration files (`vitest.config.ts`, `vitest.setup.ts`)
- Test utilities with AppStoreProvider wrapper (`__tests__/test-utils.tsx`)
- npm scripts: `test`, `test:ui`, `test:coverage`, `test:run`
- Testing documentation (`docs/testing.md`)

### Changed

- Refactored components for improved state management
- Updated `package.json` with testing dependencies and scripts

### Developer Experience

- Tests provide ~80% coverage on core business logic (lib/, context/)
- Mocked localStorage and crypto.randomUUID in test setup
- Component tests use custom render wrapper with providers

## [1.0.0] - 2026-02-03

### Added

- Server-safe style variants for buttons and badges
- Dashboard cards as server component
- Hydration skeletons for feature views
- Global `app/loading.tsx` and `app/error.tsx` boundaries
- Project documentation and expanded README
- MIT license

### Fixed

- Theme toggle hydration label mismatch
- Tightened student status typing
