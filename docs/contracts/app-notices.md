# Legal notices before publishing an app

**Before the first release of any Bubbles-Verse app, include it in the legal notice and provide its own privacy information in German and English.** Revisit both whenever a feature, data flow, service provider or operator changes. The same review applies to invitation-only apps.

## Release checklist

- [ ] Confirm the operator and contact details. Only apps with the same operator and matching particulars share the website’s legal notice. The location under the home portrait does not change the postal address.
- [ ] Register the app and add the [shared footer](../../packages/footer/README.md). Provide a direct privacy link before sign-in and on signed-in pages. Check keyboard access and small screens.
- [ ] Check the actual deployed requests and storage. Cover local data, cookies and their scope, external media, infrastructure, third countries, authentication, optional features and AI. Document purposes, legal bases, recipients, retention or deletion criteria and rights. Confirm the provider terms and any consent requirements.
- [ ] Add both app texts in [the website](../../apps/website/components/legal/app-privacy.tsx). Reuse only common explanations that apply to this app. Test the direct URLs, both languages, the switcher and the common imprint.
- [ ] Run the website type check and tests. Deploy the website notices before releasing a dependent app. Check both public destinations from the app without an account.

## Current review boundaries

The pages describe the intended Vercel deployments. Before release, check the actual Vercel runtime and security logs, Cloudinary CDN settings, iCloud mail retention, contracts and international transfer safeguards. Reconcile any configured domain-wide authentication cookies with the apps that need them. Check the necessity of storing each preference under [section 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html). The implementation and tests do not constitute legal approval.

For the Vault, review each third-party player before publishing content with embeds. The article renderer can load external frames as they approach the viewport. For the Dashboard, confirm the Supabase region and access policy, OpenAI data controls and the lifetime of usage records. The website itself only reads editorial publications on the server.

See [GDPR Articles 12, 13 and 21](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX%3A32016R0679) and the [transparency guidelines, paragraphs 11 and 35–37](https://www.edpb.europa.eu/system/files/2023-09/wp260rev01_en.pdf).
