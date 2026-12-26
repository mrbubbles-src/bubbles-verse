# @bubbles/social-cards

The five active Next.js apps share the same 1200 × 630 PNG layout, Montserrat type and local illustrations. The website has a separate bilingual portrait. Keep the public copy and image paths in the owning app.

## Add a preview

1. Add this workspace to the app and its `transpilePackages`. Wrap the existing config with `withSocialCards(config, { mascot: 'public/images/mascot.png' })` from `@bubbles/social-cards/prepare`. Use a transparent local asset. Only the website supplies the portrait, skyline and signature images instead.
2. Register the page in the app’s `lib/social.ts`. For translated apps, use `localizedPages`, `localizedPageParams` and `selectLocalizedPage` to serve `/api/og/{lang}/<page>` alongside original links. Use a short title, a public description and an optional shorter caption for the image. Keep the empty key for the home page. Use `socialMetadata` from `@bubbles/social-cards/metadata` in page or layout metadata. Set a trusted `metadataBase` in the root layout.
3. For a finite list, use [TeacherBuddy](../../apps/teacherbuddy/app/api/og/[[...page]]/route.ts) as the example. `pageParams` enumerates allowed routes. `selectPage` rejects unknown properties and nested segments. `appCard` from `@bubbles/social-cards/render` reads local files and returns a server-only `next/og` image. Apps using Cache Components can cache the bytes and restore headers with `publicPng`.
4. Check the initial HTML with a link crawler user agent. Open both `/api/og` and an actual child URL. Check the image at chat size and full size, a long title, missing pages, and the [privacy checklist](../../docs/contracts/app-notices.md).

## Publication boundary

Use generic product copy on personal, protected and browser-local pages. Avoid query parameters, arbitrary URLs, drafts, editor content or account details. The Vault checks publication before returning a title and description. Article images use `private, no-store`. Messengers can retain previously shared previews after withdrawal.

## Assets and builds

The Next configuration prepares small images with Sharp in `build/social/` on dev start and production build. It reuses each image only when the source bytes, transform settings, Sharp versions and output bytes match its adjacent `.sha256` file. Missing or damaged outputs are regenerated. Restart dev after replacing originals. This keeps native image processing out of request bundles and avoids a first-load resolution error in Bun. Turbo restores that folder alongside the Next output. Repo-local app roots must stay under `apps/` for the two traced font paths. Confirm their inclusion in the route's `.nft.json` after packaging changes.

The two Latin Montserrat WOFF files are the unmodified 500 and 800 normal faces from `@fontsource/montserrat@5.3.1`, redistributed under the [SIL Open Font License](fonts/LICENSE). Card text preserves German umlauts. Very long text is shortened in the image. The original HTML metadata retains the full title and description.
