# Changelog

## [Unreleased]

- Keep the selected palette when a cached language layout becomes visible again.

- Use the same sun, moon and 1.25-second reveal for both the direct switch and the optional light, dark and system menu. Keyboard activation starts the reveal at the control.

- Add a small sun and moon transition on hover and respect reduced motion.

- Use the app language for the theme switch and its tooltip.

- Keep the theme context stable across unrelated renders and expose the system preference explicitly. Use React's hydration snapshot for browser-only controls.
