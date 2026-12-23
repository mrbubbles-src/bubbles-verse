# Routes

## Route map

The five pages use the suffixes below after `/de` or `/en`. The [proxy](../../proxy.ts) sends old links to the browser's preferred language. The [layout](../../app/%5Blang%5D/layout.tsx) sets the document language. Activity, XP and level state are shared across both languages on the same origin. Social images live outside this page prefix.

| Route                   | Type           | Notes                                                                              |
| ----------------------- | -------------- | ---------------------------------------------------------------------------------- |
| `/`                     | main dashboard | shows XP hero, level state, messages, and log CTA                                  |
| `/history`              | client page    | groups entries by week then by day                                                 |
| `/about`                | server page    | explains the product, XP tiers, and progression                                    |
| `/level-up`             | client page    | waits for hydrated XP and redirects home when ineligible                           |
| `/log`                  | server page    | fallback route that points users back to the dashboard flow                        |
| `/api/og/{lang}/{page}` | route handler  | public image for the selected tool and language. Omit the page for the home image. |

## Navigation

- The root layout renders a persistent header with a language switch, bottom navigation, footer, and log sheet.
- The center log action is not a route change; it opens `LogEntrySheet` through `useUiStore`.
- The About route is linked from the header action, not from the bottom nav.

## Route-specific behavior

### `/`

Primary product surface. Composes:

- `SessionStartMessage`
- `XpHero`
- `LevelUpIndicator`
- `LevelRequirements`

### `/history`

- client component
- groups entries by Monday-anchored week
- computes weekly XP from aggregated daily minutes

### `/about`

- reads `XP_TIERS` and `LEVEL_DEFINITIONS`
- acts as the human-readable rules page

### `/level-up`

- guarded by `useLevelStore().isEligible`
- on success, `triggerLevelUp()` resets progress for the next level window

### `/log`

Exists as a friendly fallback only. The real logging flow lives in the dashboard sheet.
