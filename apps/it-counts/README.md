# It Counts

`it-counts` is a local-first walking and movement XP tracker. Users log minutes, earn daily XP tiers, and progress through level windows without streak pressure.

On iPhones, the Home Screen app uses the default status bar and extra top spacing in portrait. Check the wordmark and controls at rest and after pulling down on an installed copy. A Safari tab or a resized desktop viewport does not reproduce the system overlay.

## Stack

- Next.js 16 App Router
- React 19
- Zustand for app state
- `localStorage` for persisted business state
- Vitest + React Testing Library
- PWA manifest + custom service worker

## Routes

`/robots.txt` points to `/sitemap.xml`. It lists both languages of the home and About pages with reciprocal alternates. Local history, the eligibility screen and the legacy logging link are omitted. Preview deployments advertise no links.

The five page paths below follow `/de` or `/en`. Unprefixed URLs negotiate the browser language. The header switches language on the current page. Both languages read the same local activity and XP records. Keep headings, messages, accessible names and [public previews](lib/social.ts) paired in [the German dictionary](i18n/de.json). User entries never pass through a translator.

| Route                       | Purpose                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                         | Dashboard with hero, level state, CTA, and inline logging flow                                                                                  |
| `/history`                  | Logged entries grouped by week and day                                                                                                          |
| `/about`                    | Product explanation, XP tiers, level rules                                                                                                      |
| `/level-up`                 | Celebration and next-level handoff                                                                                                              |
| `/log`                      | Legacy fallback that points back to dashboard logging                                                                                           |
| `/api/og`, `/api/og/<page>` | [Link previews](../../packages/social-cards/README.md) with Dotty and public copy from `lib/social.ts`. Local activity and levels stay private. |

## Run locally

From the monorepo root:

```bash
bun install
bunx turbo dev --filter=it-counts
```

From the app folder:

```bash
cd apps/it-counts
bun run dev
```

The checked-in `dev` script binds to `http://itcounts.mrbubbles.test:3003`.

## Quality checks

```bash
cd apps/it-counts
bun run lint
bun run typecheck
bun run test:run
bun run build
```

## Shared packages

- `@bubbles/ui` - globals, fonts, shadcn-style primitives, utilities
- `@bubbles/theme` - theme provider, toggle, transitions
- `@bubbles/footer` - shared footer rendering
- `@bubbles/eslint-config` - shared lint config
- `@bubbles/typescript-config` - shared TS baseline

## Public guide

`/llms.txt` links to `/de/guide.md` and `/en/guide.md`. These static guides use the same XP tiers as the tracker. They contain no activity history. Home metadata links to the guide for that language.

## Persistence model

- activity entries live under `it-counts:entries`
- current level lives under `it-counts:current-level`
- app settings live under `it-counts:settings`
- session-only UI state stays in memory and resets on reload
- the first level-XP recompute waits for hydrated entries, so returning users do not briefly persist a zero-XP snapshot on mount
- invalid, empty, or future log dates are rejected in the sheet; if a non-UI caller still passes an invalid date, the activity store normalizes it to today as a second line of defense
- after each log write, level XP is re-synced from the post-write entries snapshot so retroactive date logs update total level XP immediately
- level 1 now establishes its start once from the first known Level-1 anchor, then freezes; later retro-logs before that frozen date do not add to current-level XP
- entry ids prefer `crypto.randomUUID()` but fall back to older Web Crypto APIs, so local logging still works in browsers that lack `randomUUID`

## Environment

No required server secrets. `NEXT_PUBLIC_SITE_URL` is optional and only affects metadata base URLs.

## Documentation

- [docs/README.md](docs/README.md)
- [docs/architecture/structure.md](docs/architecture/structure.md)
- [docs/architecture/routes.md](docs/architecture/routes.md)
- [docs/architecture/state-and-storage.md](docs/architecture/state-and-storage.md)
- [docs/development/testing.md](docs/development/testing.md)
- [docs/operations/pwa.md](docs/operations/pwa.md)
- [docs/design/level-design.md](docs/design/level-design.md)
