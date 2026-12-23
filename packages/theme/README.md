# @bubbles/theme

Wrap the app in `ThemeProvider` with its existing next-themes options. Read the selected preference from `useTheme().theme` and the effective light or dark palette from `resolvedTheme`. A system preference can resolve to either palette. Render browser-only controls once `isHydrated` is true.

`ThemeToggle` and `startVt` respect reduced motion. Apps can keep their own switch and transitions while using the shared provider. Wrap the toggle in the UI package’s `LanguageProvider` to select German or English labels.
