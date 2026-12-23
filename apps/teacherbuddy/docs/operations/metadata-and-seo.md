# TeacherBuddy metadata and link previews

## Page and image sources

The [localized root layout](../../app/%5Blang%5D/layout.tsx) sets the document language, title template, home metadata, app title and WebApplication JSON-LD. [Site URL resolution](../../lib/site-url.ts) prefers `NEXT_PUBLIC_SITE_URL`, then Vercel's hostname, then `https://teacherbuddy.mrbubbles-src.dev`. Use the intended public HTTPS origin in production.

[Public copy](../../lib/social.ts) provides the title, description and optional shorter image caption for each page. An empty key denotes the home page. A tool such as [student management](../../app/%5Blang%5D/students/page.tsx) passes its key and the current language to `metadataFor`. The result includes a canonical URL, German and English alternates, Open Graph and Twitter metadata.

The [image handler](../../app/api/og/%5B%5B...page%5D%5D/route.ts) renders Buddy and public tool copy with [next/og](../../../../packages/social-cards/README.md). Local classes, student names and quizzes stay in the browser. Use `/api/og/de/students` and `/api/og/en/students` to compare versions. Unprefixed image URLs remain available for shared links.

## Adding a tool

1. Register the suffix in [page metadata](../../lib/page-meta.ts) for the UI and [proxy](../../proxy.ts) for legacy links. Add the page under `app/[lang]` and register its public copy in `lib/social.ts`.
2. Add German UI and social text to [the dictionary](../../i18n/de.json). Make sure the route's `generateMetadata` uses that tool's key.
3. Build and check the page HTML with a link crawler user agent in both languages. Verify both images at chat size and at 1200 × 630. Check that unknown images return 404.
4. Verify the [sitemap](../../app/sitemap.ts) lists both URLs with matching alternates. The [robots route](../../app/robots.ts) references the site's sitemap.

See the [route map](../architecture/routes.md) and [app setup](../../README.md).
