# Changelog

All notable changes to `@bubbles/ui` are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

- Warm the translated route shell on focus or pointer entry and keep the globe in place during the page turn.
- Allow a sidebar to load extra navigation separately from its primary links.

- Support a horizontal scrollbar in `ScrollArea` while keeping the vertical default.

- Keep one group of controls in the `BubblesAppHeader` through the new `topActions` slot at every toolbar width.

- Use the App Router for language links and share the Website’s one-second page turn and globe animation. Resolve public and local app origins in one place for the app menu and article previews.

- Share explicit redirects for the two localized Markdown guides across the public tools.

- Support parent icons, item counts and per-link prefetch settings in the sidebar. Share single-file drops with keyboard-accessible native inputs.

- Allow long breadcrumb labels to wrap on narrow screens.

- Share page gutters, spacing and a dark blurred dialog backdrop. Keep table text inset from hover backgrounds.

- Show transparent local app icons in the language-aware app menu and mark the current app as unavailable for navigation. Position compact header hints below their controls.

- Allow sidebar sections to collapse. A group can provide a direct link next to its independent disclosure button.

- Show the Website’s illustrated Earth next to the destination language. Preserve each application’s route, filters and deep link.

- Load icons in the shared primitives through `@bubbles/ui/lib/hugeicons` so isolated test workers import only the curated set.

- Keep the shared loading skeleton still for visitors who prefer reduced motion.

- Use the Node test environment for CSS token and language routing checks.

- Keep the selected language in the sidebar user menu and support a local return destination after POST sign-out.

### Added

- Expose `FormDialogContent` for several triggers sharing a dialog while retaining the single-trigger `FormDialog` API.

- Offer `@bubbles/ui/fonts/text` for layouts that only use the heading and body fonts.

- Return language-specific Markdown with a noindex header for the public app guides.

- Share German and English routing, typed UI dictionaries and an accessible language switch. Dialogs, sheets and sidebars use localized controls.

- Provide reciprocal DE and EN sitemap entries and matching robots directives for public apps.

### Fixed

- Offer a one-hour cache policy for the public SVG tab icon in production builds.

- Keep the shared sidebar shell out of the main landmark so each app exposes its own main content and site footer.

- Show complete clipped labels on focus and hover and support touch-friendly contextual help. Expanded sidebar items only display a tooltip when clipped.

- Use Base UI open states and measured panel height for the sidebar. Skip the height transition for reduced motion.
- Keep confirmation steps mutually exclusive and expand the active sidebar path on entry. Announce the current breadcrumb as text, deduplicate form errors and avoid duplicate page controls in short lists.

### Added

- Export the ChatGPT icon through the shared Hugeicons module for the local Dashboard connection.
- Allow the sidebar user menu to submit a logout form with `logoutMethod: 'post'`.
- Share hydration snapshots with client controls and keep mobile breakpoints synchronized with their media query.
- Added the shadcn `ScrollArea` with viewport accessibility props and a thumb that resizes when nested content expands or collapses.
- Added the Magic UI marquee via shadcn with inert repeated groups and optional pointer-accessible copies.
- Added shared `--shadow-color`, `--bubbles-shadow`, and
  `--bubbles-inset-shadow` CSS tokens for theme-aware plain CSS shadows.
- Shared `ManagementActionButton` component for token-colored management row icon actions.
- Shared `FormDialog` and `StagedConfirmDialog` components for reusable create/edit and staged destructive modal flows across apps.
- Added the shadcn CLI `table` primitive plus a shared `ManagementTable` wrapper for editorial admin-style list screens.
- Shared `Pagination` component plus `getPaginationItems()` helper for classic paged lists with compact chips and optional page-size selection.
- Shared Hugeicons exports for arrow-up-right link indicators used by markdown rendering.

### Changed

- `@bubbles/ui` README now documents the shared dialog shells and pagination entrypoint alongside the existing shell components.
- `@bubbles/ui` README now also documents the shared `ManagementTable` entrypoint and its relationship to the shadcn-installed base table primitive.
- `Badge` now has explicit `draft` and `published` variants backed by Catppuccin yellow and green tokens from `globals.css`.
- Shared form and staged confirmation dialogs now use a larger `text-lg` readable text baseline by default.
- `ManagementTable` now overrides the shadcn table primitive's default `whitespace-nowrap` behavior so editorial content can wrap normally and only opt specific columns back into no-wrap where it is actually needed.
- Raised the shared desktop typography baseline for primary controls, menus, dialogs, cards, and sidebar navigation from extra-small defaults to a more readable `text-sm`/`text-base` scale.
- Raised shared `Badge` chips from the old micro-label sizing so dashboard status and taxonomy labels no longer read noticeably smaller than the surrounding UI.
- Raised shared `Badge` chips one more step to a clearer `text-sm` size so status labels stay readable even after the dashboard content width opened up.
- Tuned shared `Badge` chips back down one step and switched them to `font-semibold` so they stay readable without visually overpowering nearby body text.
- Sidebar actions can now cancel their follow-up navigation, which lets apps gate destructive sidebar actions behind a confirmation step.
- Sidebar trailing actions can now open shared one-step or staged confirmation dialogs before they run destructive app callbacks or follow-up navigation.
- Destructive dropdown items no longer get their descendant text reset to the neutral accent color, so nested actions like the sidebar logout link render with the expected destructive treatment again.
- Normal dropdown hover and focus states now keep `foreground` text so nested labels stay readable against the shared translucent hover background.
- The shared sidebar inset now sets `min-w-0`, which prevents wide dashboard content from forcing the whole inset shell into horizontal page scrolling beside the desktop sidebar.
- The shared sidebar rail no longer ships a browser-default `title` tooltip, avoiding mixed native-vs-shared tooltip behavior inside apps.
- Shared sidebar trailing actions now keep a stronger parent-hover contrast and explicit pointer cursor, which makes compact affordances like draft-dismiss buttons easier to spot in both light and dark themes.
- Nested sidebar links now span the full available subnav width and reserve space for trailing actions, which prevents indented child items from collapsing into short overlapping pills.
- Nested sidebar lists now avoid forcing `w-full` inside clipped collapsible containers, so indented child pills keep their right-side corner radius instead of getting visually cut off.
- Nested sidebar draft actions now use their own sub-item-scoped button treatment instead of the broader top-level action primitive, which keeps hover, active color, and hitbox behavior stable around child-item dismiss controls.
- Nested sidebar draft pills now ease their hover/active color transitions more smoothly and keep their dismiss icon vertically centered beside the label.
- Sidebar items can now separate route matching (`href`) from actual link navigation (`navigateHref`), which lets apps reopen draft routes with query state without breaking active nav matching.
- Shared select popovers now use a more solid surface plus stronger highlighted item contrast, so hovered options remain readable in both themes.

## [1.1.0] - 2026-04-17

### Added

- Package README, `docs/`, and this changelog.
- Shared `@bubbles/ui/fonts` export for Montserrat, Poppins, and Fira Code via `next/font/google`.
- Added `docs/sidebar-v1-spec.md` to capture the agreed v1 shared sidebar layout contract before implementation.
- Added `docs/sidebar-header-direction.md` to capture the intended split between global header defaults, injected app-specific header content, and future `className` override hooks.
- Shared `BubblesSidebarLayout`, `BubblesBreadcrumbs`, and typed sidebar helpers for reusable inset app shells.
- `@bubbles/ui` Vitest setup covering the shared sidebar layout behavior.

### Changed

- Richer README and `docs/overview.md` (layering, conventions, anti-patterns).
- `globals.css` typography defaults now read shared heading, body, and code font variables.
- `SelectContent` defaults back to popper-style content-fit positioning; opt into trigger alignment with `alignItemWithTrigger={true}`.
- Sidebar-specific shared components now live under `src/components/bubbles-sidebar/` instead of being scattered directly in the top-level components folder.
- `BubblesSidebarLayout` is now a cleaner shell-only API: consumer apps inject their own top bar through `header` instead of passing TeacherBuddy-shaped header props directly into the layout.
- Added shared `BubblesAppHeader` plus exported `BubblesAppHeaderProps`, `BubblesAppHeaderClassNames`, and `BubblesSidebarLayoutClassNames` so apps can compose header-specific extras and targeted style overrides without editing the package.
- `BubblesSidebarLayout` now provides a sticky shared header with optional description and action slots, larger sidebar typography, and more generous brand sizing.
- The shared sidebar header now keeps page-help actions beside supporting copy, separates utility actions more clearly, and avoids awkward desktop wrapping.
- The shared header now anchors breadcrumb content directly beside the sidebar trigger and supports clearer utility grouping with vertical separators.
- Shared shell alignment is polished further: centered sidebar branding, vertically centered trigger/meta layout, and tighter utility control grouping.
- Collapsed sidebar navigation now hides top-level labels completely instead of letting truncated text peek through icon mode.
- Shared header utility separators can now be nudged cleanly into visual alignment with neighboring controls.
- `BubblesSidebarLayout` now supports a dedicated `mobileHeaderActions` slot so mobile top-row utilities can sit beside breadcrumbs while lower mobile actions stay centered.
- Inset shells now clip their sticky header/content to the same rounded corners top and bottom, so the shared package keeps consistent corner radii across apps.

### Fixed

- Mount shared header actions once so inputs and subscriptions survive layout changes.

- Render unlinked ancestor breadcrumbs as plain text and mark the final segment as the current page.

- Fixed shared right-side `SheetContent` classes so desktop sheets render and animate correctly again instead of only the mobile bottom-sheet path working reliably.
- Relaxed the shared sidebar header subtitle clamp so longer app descriptions stay readable instead of collapsing into a single aggressively truncated line.
