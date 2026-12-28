# @bubbles/footer

Use the same signature in every Bubbles-Verse app, including the signed-out login screen.

```tsx
import { Footer } from '@bubbles/footer';

<Footer app="teacherbuddy" language="en" />;
```

The footer owns the year, author, Catppuccin credit, translated legal links and responsive layout. Keep it after the main landmark and clear of sticky navigation. The optional image, custom links and children remain available for existing consumers. The personal website keeps the illustrated contact section separate.

The available width inside `.footer-row` determines the breaks. Below 44rem the signature and credit stack and center. Below 30rem the two legal links share a separate line. Reserve space for a floating control with `--footer-clearance` only while it sits beside the text.

## Before releasing a new app

1. Confirm that Manuel operates the app and that the [shared notice and release requirements](../../docs/contracts/app-notices.md) apply.
2. Add the public name and a stable URL slug in [legalApps](src/legal.ts). The website uses the registry for the list of covered products, static routes and navigation.
3. Add the app’s actual data handling in German and English in [app-privacy.tsx](../../apps/website/components/legal/app-privacy.tsx). The website type check requires an entry for each slug. Review shared sections, including hosting, images, sign-in and local storage.
4. Use `<Footer app="…" language="…" />` in the relevant layouts. Verify both links before publishing.

The website uses relative links. Sibling apps point to `http://website.mrbubbles.test:3000` in development and `https://mrbubbles-src.dev` in builds. The shared legal notice lives at `/de/impressum` and `/en/legal-notice`. Privacy destinations are `/de/datenschutz/<app>` and `/en/privacy/<app>`. The website itself uses the two privacy paths without a suffix.
