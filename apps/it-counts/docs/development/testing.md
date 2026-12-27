# Testing

## Overview

`it-counts` uses Vitest with jsdom and React Testing Library. The suite covers pure business rules, Zustand stores, component behavior, PWA behavior, and a basic accessibility audit.

## Configuration

Key files:

- [`vitest.config.ts`](../../vitest.config.ts)
- [`vitest.setup.ts`](../../vitest.setup.ts)

Current setup:

- The `node` project runs selected logic, manifest and service worker tests without a browser. The `dom` project runs the remaining tests in jsdom, including storage and hooks.
- globals: enabled
- DOM setup loads `@testing-library/jest-dom/vitest`.
- coverage include: `lib/**`

## Test areas

| Area             | Examples                                                                        |
| ---------------- | ------------------------------------------------------------------------------- |
| `lib/`           | dates, XP tiers, level rules, messages, storage validation, level-window XP sum |
| `hooks/`         | activity, level, settings, and UI stores                                        |
| `components/`    | dashboard, log sheet, session-start messaging, bottom nav, level-up flow        |
| `pwa/`           | manifest, service worker registration, service worker caching logic             |
| `accessibility/` | app-level a11y audit                                                            |

Add a file to `nodeTests` in the Vitest configuration only if it can run without browser globals. The same list excludes those files from the DOM project.

## Run commands

```bash
cd apps/it-counts
bun run test
bun run test:run
bun run test:coverage
bun run test:ui
```

## Notes

- Use `getInitialState()` for Zustand defaults. Each test resets the live store in `beforeEach`, so `getState()` reflects the fixture. Use it for actions and hydration checks.
- `vitest.setup.ts` clears `localStorage` after each DOM test.
- The suite relies heavily on business-rule testing because XP and level progression are data-sensitive.
- PWA tests exist specifically to catch stale-cache regressions.
