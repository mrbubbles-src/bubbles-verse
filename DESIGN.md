---
name: bubbles-verse
description: Shared Catppuccin-based controls, individual app layouts and the personal MrBubbles website.
colors:
  latte-base: 'oklch(0.9578 0.0058 264.53)'
  latte-mantle: 'oklch(0.9335 0.0087 264.52)'
  latte-crust: 'oklch(0.906 0.0117 264.51)'
  latte-text: 'oklch(0.4355 0.043 279.33)'
  latte-subtext: 'oklch(0.5471 0.0343 279.08)'
  latte-surface: 'oklch(0.8575 0.0145 268.48)'
  latte-mauve: 'oklch(0.5547 0.2503 297.02)'
  latte-red: 'oklch(0.5505 0.2155 19.81)'
  latte-blue: 'oklch(0.5586 0.2255 262.09)'
  latte-green: 'oklch(0.625 0.1772 140.44)'
  mocha-base: 'oklch(0.2429 0.0304 283.91)'
  mocha-mantle: 'oklch(0.2155 0.0254 284.06)'
  mocha-crust: 'oklch(0.1828 0.0204 284.2)'
  mocha-text: 'oklch(0.8787 0.0426 272.28)'
  mocha-subtext: 'oklch(0.751 0.0396 273.93)'
  mocha-surface: 'oklch(0.324 0.0319 281.98)'
  mocha-mauve: 'oklch(0.7871 0.1187 304.77)'
  mocha-red: 'oklch(0.7556 0.1297 2.76)'
  mocha-blue: 'oklch(0.7664 0.1113 259.88)'
  mocha-green: 'oklch(0.8577 0.1092 142.72)'
typography:
  display:
    fontFamily: 'Montserrat, system-ui, sans-serif'
    fontSize: 'clamp(4rem, 11vw, 5rem)'
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: 'normal'
  headline:
    fontFamily: 'Montserrat, system-ui, sans-serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 'normal'
  title:
    fontFamily: 'Montserrat, system-ui, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 'normal'
  body:
    fontFamily: 'Poppins, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: 'normal'
  label:
    fontFamily: 'Poppins, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: '0.12em'
rounded:
  sm: '0.125rem'
  md: '0.125rem'
  lg: '0.125rem'
  xl: '0.125rem'
  '2xl': '0.125rem'
spacing:
  xs: '0.25rem'
  sm: '0.5rem'
  md: '1rem'
  lg: '1.5rem'
  xl: '2rem'
components:
  button-primary:
    backgroundColor: '{colors.mocha-mauve}'
    textColor: '{colors.mocha-base}'
    rounded: '{rounded.md}'
    padding: '0.375rem 0.75rem'
    height: '2rem'
  button-outline:
    backgroundColor: 'transparent'
    textColor: '{colors.mocha-text}'
    rounded: '{rounded.md}'
    padding: '0.375rem 0.75rem'
    height: '2rem'
  card:
    backgroundColor: '{colors.mocha-mantle}'
    textColor: '{colors.mocha-text}'
    rounded: '{rounded.lg}'
    padding: '1rem'
  input:
    backgroundColor: '{colors.mocha-surface}'
    textColor: '{colors.mocha-text}'
    rounded: '{rounded.md}'
    padding: '0.25rem 0.75rem'
    height: '2rem'
---

# Bubbles-Verse design

## 1. Overview

Use [PRODUCT.md](PRODUCT.md) to understand who is using each app and what they came to do. This document describes the visual choices. Its front matter records defaults for the shared controls. The running apps get their styles from [the UI package](packages/ui/src/styles/globals.css) and their own stylesheets.

| Surface                                             | Design direction                                                                                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Website](apps/website/README.md)                   | Manuel’s bilingual logbook. Lead with the portrait, Cologne skyline and short introduction. Use whitespace, illustrations and type to connect projects, mascots, career and contact. |
| [Dashboard](apps/dashboard/README.md)               | A workspace for writing and reviewing. Keep the current app, environment, draft state and publishing action easy to distinguish. Show the real preview near the fields.              |
| [TeacherBuddy](apps/teacherbuddy/README.md)         | Clear actions for a busy classroom. Prioritize readable names, questions and results. Keep rosters and editing controls out of presentation views where appropriate.                 |
| [It Counts](apps/it-counts/README.md)               | Phone-friendly activity logging. Reserve space for the bottom navigation and keyboard. Let Dotty acknowledge small steps without pressure.                                           |
| [The Coding Vault](apps/the-coding-vault/README.md) | Reading first. Keep headings and prose legible, category navigation easy to reach and wide code or tables independently scrollable.                                                  |

## 2. Color and identity

Shared controls use Catppuccin Latte and Mocha. Use semantic tokens such as `bg-background`, `text-foreground`, `text-muted-foreground`, `bg-card`, `border-border` and `ring-ring`. Mauve highlights primary actions, focus and selection. Pair meaningful colors with words or icons.

The [website palette](apps/website/app/globals.css) sets its own night and morning colors. Night uses a `#201b30` sky, `#d3b9ff` headings and `#ffac98` accents. Morning uses `#f4f3fc`, `#573d87` and `#b94536`. Preserve the portrait, the natural proportions of the skyline and the legibility of the wordmark against both skies.

Buddy, Vaulty, Dotty, Orbit and Shellby have different shapes and jobs. Their eyes, soft highlights and warm outlines connect them. MrBubbles represents Manuel. Use the [mascot skill](.agents/skills/bubbles-verse-mascots/SKILL.md) for reference art, lettering, icon exports and the checks for each new sibling.

## 3. Typography

[Shared fonts](packages/ui/src/fonts.ts) provide Montserrat for headings, Poppins for body copy and Fira Code for code. Use the app's existing variables. The website ships its own Montserrat for headings and body copy. TeacherBuddy loads Geist. The Vault declares its own reading styles.

Use one clear page title. Let headings wrap at small widths. A short label should make sense without an icon. Keep important instructions and errors visible. Use the [shared text hints](packages/ui/src/components/text-hint.tsx) for occasional extra context and to reveal a clipped value. Verify actual overflow, keyboard focus, touch and Escape.

## 4. Layout and depth

Start with the smallest viewport. Keep a readable measure and group related actions. Use space and headings before adding containers. A card suits a project with an image, description and links, or a tool with a single task. Cards, images, menus and ordinary controls share `--radius: 0.125rem`. Preserve circles for portraits, planets, indicators and other intentional round shapes.

Keep standalone icons unframed. A button can use a tonal background to clarify its action. Reserve larger shadows for floating controls, popovers, sheets and dialogs. The website header gains a translucent background as the page scrolls to maintain contrast over content.

## 5. Components

- Compose the existing [shadcn primitives](packages/ui/src/components/shadcn) and shared components. Keep app-specific logic and content in the app. Follow the [repo UI guidance](AGENTS.md) when adding primitives.
- Use the shared [Button](packages/ui/src/components/shadcn/button.tsx), [Input](packages/ui/src/components/shadcn/input.tsx) and [Card](packages/ui/src/components/shadcn/card.tsx) variants. Keep a visible focus ring. Enlarge touch targets around compact controls where space permits.
- In editors, distinguish changing a draft, publishing and withdrawing. Show both languages when comparing an optional translation. Leave the source available and require a deliberate action to apply a suggestion.
- Keep the website navigation visible while scrolling. Skip links to empty sections. Preserve active language and section when possible. Keep project links to live sites and repositories independent.
- Use [the shared footer](packages/footer/README.md) on public pages, sign-in screens and signed-in shells. Leave room for sticky controls. The illustrated contact area belongs to the website.
- Use [shared link previews](packages/social-cards/README.md) with local artwork and public copy. Personalized or protected pages use a generic app image.

## 6. Motion and review

The website uses a 1.25 second theme reveal and a separate page turn for language changes. The [navigation stylesheet](apps/website/app/navigation.css) defines both. The shared UI theme transition lasts one second. Honor reduced motion and the website pause control. Keep decorative motion out of the reading path and stop work off screen.

Check narrow and wide layouts in a real browser. Include long labels, empty content, both themes, keyboard navigation, reduced motion and language changes where supported. Aim for WCAG AA contrast and readable text at increased zoom. Before a new app goes live, run the [privacy and legal review](docs/contracts/app-notices.md).
