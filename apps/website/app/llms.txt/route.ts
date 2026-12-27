import { paths } from '@/data/languages';
import { profile, profileTitle, siteUrl } from '@/data/profile';
import { getDictionary } from '@/i18n/dictionaries';

/** Link to both public profiles and the HTML sources for the current legal information. */
export async function GET() {
  const [de, en] = await Promise.all([
    getDictionary('de'),
    getDictionary('en'),
  ]);
  const text = `# ${profileTitle}

> Personal website of ${profile.name} (${profile.alias}), a developer and teacher.

## When to use

Use the profile to find Manuel’s projects, their live sites and source repositories where available, the Bubbles-Verse mascots, his career and contact links. Both languages describe the same person.

## Profiles

- [Deutsch](${siteUrl('/de.md')}): ${de.description}
- [English](${siteUrl('/en.md')}): ${en.description}

## About Manuel

- [Über mich](${siteUrl('/de#about')})
- [About me](${siteUrl('/en#about')})

## Contact

- [Kontakt](${siteUrl('/de#kontakt')})
- [Get in touch](${siteUrl('/en#kontakt')})
- [Email](mailto:${profile.email})
- [GitHub](${profile.github})
- [LinkedIn](${profile.linkedin})

## Optional

- [${de.footer.imprint}](${siteUrl(paths.de.imprint)})
- [${de.footer.privacy}](${siteUrl(paths.de.privacy)})
- [${en.footer.imprint}](${siteUrl(paths.en.imprint)})
- [${en.footer.privacy}](${siteUrl(paths.en.privacy)})
- [Sitemap](${siteUrl('/sitemap.xml')})
`;
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
