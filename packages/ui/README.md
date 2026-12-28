# `@bubbles/ui`

Shared **React 19** UI layer for bubbles-verse: Tailwind v4, **Base UI**, **Hugeicons**, **CVA**, **next-themes**, **Sonner**, and **shadcn**-style building blocks. Apps should import **stable subpath exports** so bundlers tree-shake and API surface stays explicit.

## Public guides

Use `appGuide` from `@bubbles/ui/lib/app-guide` in a static route handler for a separate Markdown guide. Pass a public copy function for German and English. The response identifies the language and keeps the HTML page as the search result.

## App languages

Use `@bubbles/ui/lib/language-routing` in the proxy for legacy page URLs and validate `[lang]` in the server layout. Keep API routes, assets and auth callbacks outside the matcher. Pass the language to `LanguageProvider` from `@bubbles/ui/components/language-provider` and place `LanguageSwitch` from `@bubbles/ui/components/language` near the theme control. The address identifies the language without a cookie.

Use `LanguageLink` for translated slugs such as `/de/datenschutz` and `/en/privacy`. It reads filters and fragments on activation and navigates through the App Router with `scroll: false`. If a newly streamed segment scrolls to the fragment, the link restores the previous position before the new page snapshot. Modified clicks and no-script visits retain ordinary link behavior.

Focus or pointer entry prefetches the target route shell once per URL until invalidation. The globe gives feedback while the router is pending. In a loading header, reserve the same widths and gaps for adjacent controls so the globe stays on its axis.

Set `style={{ viewTransitionName: 'root' }}` on the application’s `<html>` element to keep both page snapshots available alongside the named globe. Only explicit language changes carry the `language` transition type. The shared stylesheet turns the page for one second. If a streamed layout initially replaces its header with a loading state, render the decorative `LanguageGlobe` at the matching position. Reduced motion skips the turn.

`createCopy` in `@bubbles/ui/lib/languages` pairs one source language with a translated dictionary. Use `t` for literals with numbered placeholders and `label` for existing lists of interface text. Never translate user data or persisted identifiers through a UI dictionary. Use `href` to keep internal page links in the selected language. See [It Counts](../../apps/it-counts/i18n).

The sidebar user menu localizes profile and sign-out actions. For POST logout, pass a same-app `afterLogoutHref` such as `/en/login` for the hidden `next` field. The receiving endpoint must validate the destination.

## Page layout

Use `bubbles-frame` once on a page container for a centered width and responsive gutters. Pair `--page-start` and `--page-gap` with the page's vertical padding and spacing. Narrow reading columns and interactive canvases can set their own inner width. Shared dialogs and sheets use `bubbles-overlay`, including in light mode.

## App navigation

Place `AppSwitcher` from `@bubbles/ui/components/app-switcher` after the language and theme controls. Pass the current app ID to mark its row with a check. It stays in the same position as a disabled menu item with `aria-current`. The trigger keeps its space and stays disabled until hydration. The Website uses its project links instead.

The app menu loads transparent 48 × 48 PNGs from `src/assets/favicons` on the current origin when opened. Use the transparent favicon frame where available. For TeacherBuddy and Dashboard, fit the original `teacherbuddy-icon-transparent.png` and `bubbles-verse-dashboard-icon.webp` artwork into a transparent square. Browser favicons keep their own backgrounds.

The switcher opens the selected app’s language root in a new tab. It drops the current path, query and fragment. Development uses the workspace hosts and ports. Builds use the public domains. The Dashboard link is marked private and still requires sign-in.

If a local app uses a different port, start the dev processes with the same port map, for example `NEXT_PUBLIC_BUBBLES_DEV_PORTS='teacherbuddy=3102&the-coding-vault=3101'`. The menu and Dashboard article previews share these development addresses through `appOrigin` in `@bubbles/ui/lib/app-origins`. Start each target server on its matching port. Public domains and build links stay fixed.

Use `SwitchHint` from `@bubbles/ui/components/switch-hint` around an existing focusable header control. Use its accessible name for the label. The hint appears below the control and can be disabled while a menu is open. Keep the switches inside the same `LanguageProvider` so all hints finish closing before the page turn starts.

## Add to a workspace

In `package.json`:

```json
{
  "dependencies": {
    "@bubbles/ui": "workspace:*"
  }
}
```

Run `bun install` from the **monorepo root**.

## Public sitemaps

`@bubbles/ui/lib/sitemap` pairs canonical DE and EN URLs for an app’s public paths. Call `isPreview()` before reading dynamic data. Use the same trusted origin for `publicRobots`, `localizedSitemap` and page metadata. The calling app owns publication checks.

## SVG tab icon

For apps with a public, static `app/icon0.svg`, set `headers: appIconHeaders` in the Next config using `@bubbles/ui/lib/app-icon-headers`. If the app already sets headers, append the rules to its existing list. Production browsers can reuse this file for an hour. Next adds a content version to the icon URL. A direct unversioned request can keep the previous artwork for up to an hour. Development adds no rules.

## Contextual help

Use `HelpTip` from `@bubbles/ui/components/text-hint` beside a label for supplementary information on focus, hover or tap. Give the button a short descriptive `label`. Keep essential instructions in the form. Wrap an existing focusable element in `OverflowTooltip` and pass the full `text`. It checks actual clipping on each interaction. Use `data-overflow-text` on custom text containers or the existing `truncate` and `line-clamp-2` utilities.

## Browser state

`@bubbles/ui/hooks/use-hydrated` exposes `useHydrated()` for browser-only UI after the initial server render. `useIsMobile(width)` from `@bubbles/ui/hooks/use-mobile` subscribes to the active media query and defaults to a 768px breakpoint.

## Public exports

From [`package.json`](package.json) `exports` (wildcard = any file under that tree):

| Specifier                    | Role                                                                       |
| ---------------------------- | -------------------------------------------------------------------------- |
| `@bubbles/ui/globals.css`    | Tailwind / token entry — import **once** in the app root layout.           |
| `@bubbles/ui/postcss.config` | Shared Postcss for apps that want identical pipeline to the design system. |
| `@bubbles/ui/fonts`          | Shared `next/font/google` objects for Montserrat, Poppins, and Fira Code.  |
| `@bubbles/ui/fonts/text`     | Montserrat and Poppins for apps that do not display code.                  |
| `@bubbles/ui/shadcn/*`       | Low-level primitives (buttons, forms, dialog, …).                          |
| `@bubbles/ui/components/*`   | Higher-level composed components shipped with the package.                 |
| `@bubbles/ui/lib/*`          | Utilities (`cn`, helpers, shared Hugeicons exports).                       |
| `@bubbles/ui/hooks/*`        | Hooks intended for reuse (forms, theme, etc.).                             |

The global stylesheet also exposes runtime CSS tokens such as
`--shadow-color`, `--bubbles-shadow`, and `--bubbles-inset-shadow` for package
CSS that cannot use Tailwind utilities directly. Tailwind consumers can use the
matching `shadow-bubbles` and `inset-shadow-bubbles` utilities.

Use [Scroll Area](https://ui.shadcn.com/docs/components/base/scroll-area) from `@bubbles/ui/shadcn/scroll-area` for native scrolling with a draggable thumb. It defaults to vertical scrolling. Set `orientation="horizontal"` for a horizontal thumb. Pass an accessible name and role through `viewportProps`. Constrain the viewport along the scrolling axis in the consuming app. The content element tracks size changes when nested disclosures open and close.

The [Magic UI marquee](https://magicui.design/docs/components/marquee) is available at `@bubbles/ui/shadcn/marquee`. Repeated groups are hidden from assistive technology and inert by default. For clickable repeats, supply `copies` with no IDs or tab stops. The consuming app supplies a pause control and a static or scrollable alternative for keyboard, touch and reduced motion.

### Example

```tsx
import { firaCode, montserrat, poppins } from '@bubbles/ui/fonts';
import { Button } from '@bubbles/ui/shadcn/button';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import '@bubbles/ui/globals.css';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      className={`${montserrat.variable} ${poppins.variable} ${firaCode.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

Do **not** deep-import paths that are not listed in `exports` — they may break under package encapsulation.

## Tailwind and Prettier

Root Prettier config sets `tailwindStylesheet` to **`packages/ui/src/styles/globals.css`**. That file is the canonical class/token source for **Tailwind class sorting** across the repo. If you relocate it, update [`.prettierrc`](../../.prettierrc).

## Scripts (from `packages/ui`)

| Command             | Purpose                   |
| ------------------- | ------------------------- |
| `bun run lint`      | ESLint                    |
| `bun run format`    | Prettier for `ts` / `tsx` |
| `bun run typecheck` | `tsc --noEmit`            |

Via Turbo: `bunx turbo run lint typecheck --filter=@bubbles/ui`.

## When to change this package

- **Do:** Visual primitives, shared hooks, token tweaks, cross-app form controls.
- **Don’t:** App routes, server-only data loading, or copy that belongs to a single marketing site — keep those in `apps/<name>`.
  `SelectContent` defaults to popper-style content-fit positioning. Pass
  `alignItemWithTrigger={true}` when a consumer needs the popup width/alignment to
  track the trigger exactly.

## Typography baseline

`globals.css` ships heading, body, and code defaults that read `--font-heading`, `--font-body`, and `--font-code`.
Those variables stay inert until a consuming app applies the classes from `@bubbles/ui/fonts` on `<html>`.

Shared control primitives now default to a `text-sm`-first baseline for forms, menus, dialogs, cards, and sidebar navigation so app shells do not need to fight tiny desktop typography case by case.

`Badge` now sits one step below body copy at `text-xs` with `font-semibold`, so inline status and category labels stay readable without overpowering adjacent text.

More detail: [docs/architecture/overview.md](docs/architecture/overview.md) · [CHANGELOG.md](CHANGELOG.md)

Shared sidebar layout docs: [docs/contracts/sidebar-v1-spec.md](docs/contracts/sidebar-v1-spec.md)

Header API direction note: [docs/contracts/sidebar-header-direction.md](docs/contracts/sidebar-header-direction.md)

Shared shell entrypoints:

- `@bubbles/ui/components/bubbles-app-header`
- `@bubbles/ui/components/bubbles-sidebar-layout`
- `@bubbles/ui/components/bubbles-breadcrumbs`
- `@bubbles/ui/components/form-dialog`
- `@bubbles/ui/components/staged-confirm-dialog`
- `@bubbles/ui/components/management-action-button`
- `@bubbles/ui/components/management-table`
- `@bubbles/ui/components/pagination`
- `@bubbles/ui/lib/bubbles-sidebar`

`FormDialog` and `StagedConfirmDialog` ship shared modal shells for:

- create / edit forms with consistent header and sizing
- staged destructive confirmations with one explicit pause step

For a list with many form triggers, pass a `FormDialogContent` element as each `DialogTrigger` payload. Render the selected element from one `Dialog` root so only the active form mounts. Put a tooltip around the trigger and forward dialog props to its button.

`Pagination` ships a shared classic list footer with:

- prev / next actions
- condensed page chips with ellipsis
- optional page-size selector
- support for either `href` builders, callbacks, or both

`ManagementTable` ships a shared editorial table shell built on top of the shadcn CLI-installed `table` primitive:

- responsive overflow wrapper from the shared shadcn base
- consistent header-label styling for management screens
- shared row and cell spacing so app tables stop repeating raw `<table>` setup

`ManagementActionButton` ships the standard icon affordance for management table action columns. Use `tone="edit"`, `tone="create"`, `tone="preview"`, or `tone="delete"` so row actions stay color-coded through shared Catppuccin tokens.

`Badge` includes status variants for editorial states:

- `variant="draft"` uses the shared yellow token family.
- `variant="published"` uses the shared green token family.

The active sidebar branch opens on entry. A manual toggle stays in effect while the group remains active. Breadcrumbs with a destination expose a link for navigation. The last item always uses `aria-current="page"` and remains plain text.

Give a collapsible section a `leading` icon to keep one named button in its collapsed rail. Items may display a `count`. Set `prefetch: false` on article links to avoid fetching an entire library while browsing its navigation.

`FileDropInput` and `useFileDrop` accept one dropped file. Keep the picker available and call the same size, type and permission checks for both inputs. A disabled control ignores drops. Text, links and sortable rows keep their own drag events.

Sidebar trailing actions can optionally define a shared confirmation dialog via `action.confirm`, including staged two-step confirms, so apps do not need to fall back to `window.confirm` for destructive draft-discard flows. Each step may use a dialog or alert surface. Closing either step resets the confirmation flow.

Sidebar trailing actions now also render with a clear pointer cursor and a shared hover-state background when their parent item is hovered, so small destructive affordances like draft-dismiss icons stay readable in both themes. Nested sidebar items now also stretch to the full available subnav width while reserving trailing-action space, so indented child links do not collapse into narrow pills when apps attach actions like draft-dismiss buttons.

Sidebar items may optionally expose a separate `navigateHref` when the visible link target should differ from the active-route matching href, for example when an app wants one draft item to reopen a route with query-state while still matching the clean pathname in the sidebar.

Shared `SelectContent` now uses a more opaque popover surface and stronger highlight contrast, so hovered select options stay readable instead of fading into translucent backgrounds.

`BubblesSidebarLayout` now stays focused on the shell itself:

- sidebar provider + inset layout
- optional `additionalNavigation` after the primary links for independently streamed sections
- centered logo behavior in expanded/collapsed states
- recursive navigation
- optional authenticated footer menu
- icon-collapse mode without top-level text bleed
- `min-w-0` on the inset shell so wide inner content cannot force horizontal page scrolling beside the desktop sidebar
- no browser-default `title` tooltip on the sidebar rail; shell interactions should rely on the shared tooltip primitives instead

Destructive dropdown items now keep their own destructive text treatment even when they render nested links or other child content, so footer actions like sidebar logout remain visibly dangerous.

Normal dropdown hover and focus states now keep `foreground` text instead of switching to `accent-foreground`, which avoids low-contrast menu labels on the shared translucent hover background.

App-specific top bars now belong in `BubblesAppHeader`, which apps inject into the layout through the `header` prop. That keeps package-level sidebar behavior opinionated while route metadata, timers, help affordances, theme controls, and similar extras stay app-owned. Both shared components expose focused `classNames` hook points so small per-app alignment tweaks no longer require package edits.

Use `topActions` for a single group of language, theme and app controls at the right edge. Each named globe must appear only once per layout, even when a duplicate would be hidden by CSS. Use `mobileTopActions` for mobile-only utilities. The `actions` slot moves from below the title to beside it when the toolbar container reaches `@3xl`. Its controls stay mounted as the layout changes, preserving state and focus.
