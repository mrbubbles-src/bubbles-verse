# @bubbles/theme

Wrap the app in `ThemeProvider` with its existing next-themes options. Read the selected preference from `useTheme().theme` and the effective light or dark palette from `resolvedTheme`. A system preference can resolve to either palette. Render browser-only controls once `isHydrated` is true.

The server document runs the theme bootstrap before paint. Client-side language navigation uses the existing document. When a cached layout becomes visible again, the provider restores the most recently stored preference for its storage key.

Use `<ThemeToggle />` inside the provider. The shared UI stylesheet supplies the 1.25-second circular reveal. It starts at the pointer or the center of the keyboard-activated control. The document class determines the visible icon before hydration. Reduced motion and browsers without View Transitions switch immediately.

The button switches directly between light and dark, including when the initial palette follows the OS. `LanguageProvider` from `@bubbles/ui` supplies the German or English labels. The Website passes `language` and its own `labels` for the two actions and initial tooltip.
