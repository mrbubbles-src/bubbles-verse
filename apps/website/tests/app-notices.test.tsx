import { Footer } from '@bubbles/footer';
import {
  isLegalApp,
  legalApps,
  legalLinks,
  legalPaths,
  privacyPath,
} from '@bubbles/footer/legal';
import { render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  generateMetadata,
  generateStaticParams,
} from '@/app/[lang]/[slug]/[app]/page';
import { LegalDirectory } from '@/components/legal/legal-directory';
import { PrivacyNotice } from '@/components/legal/privacy';
import { languages } from '@/data/languages';

afterEach(() => vi.unstubAllEnvs());

for (const language of languages) {
  const de = language === 'de';
  const apps = Object.keys(legalApps).filter(isLegalApp);
  const routes = generateStaticParams({ params: { lang: language } });

  it('lists every app in the common notice for ' + language, () => {
    render(<LegalDirectory language={language} />);
    expect(routes).toHaveLength(apps.length);
    for (const app of apps) {
      expect(
        screen.getByRole('link', { name: legalApps[app] })
      ).toHaveAttribute('href', privacyPath(language, app));
    }
  });

  it.each(apps)(
    'pairs the footer and localized privacy page for %s in ' + language,
    async (app) => {
      vi.stubEnv('NODE_ENV', 'production');
      render(
        <>
          <Footer app={app} language={language} />
          <PrivacyNotice app={app} language={language} />
        </>
      );
      const footer = within(screen.getByRole('contentinfo'));
      const privacy = footer.getByRole('link', {
        name: de ? 'Datenschutz' : 'Privacy',
      });
      expect(
        footer.getByRole('link', { name: de ? 'Impressum' : 'Legal notice' })
      ).toHaveAttribute(
        'href',
        'https://mrbubbles-src.dev' + legalPaths[language].imprint
      );
      expect(privacy).toHaveAttribute(
        'href',
        'https://mrbubbles-src.dev' + privacyPath(language, app)
      );
      expect(privacy).toHaveAttribute('target', '_blank');
      expect(privacy).toHaveAttribute('rel', 'noopener noreferrer');
      const article = screen.getByRole('article');
      expect(article).toHaveTextContent(legalApps[app]);
      expect(article.textContent).not.toMatch(
        /Turnstile|Analytics|Google Ads|Novari|Kontaktformular/
      );
      const heading = within(article).getByRole('heading', {
        name: legalApps[app],
      });
      expect(heading.parentElement).toHaveTextContent(
        {
          'it-counts': /Service Worker/i,
          teacherbuddy: /[Qq]uiz/,
          dashboard: /Supabase/,
          'the-coding-vault': /Discord/,
        }[app]
      );
      if (app !== 'dashboard')
        expect(article.textContent).not.toContain('OpenAI');
      if (app === 'it-counts' || app === 'teacherbuddy')
        expect(article.textContent).not.toContain('Cloudinary');
      const params = routes.find((r) => r.app === app)!;
      const metadata = await generateMetadata({
        searchParams: Promise.resolve({}),
        params: Promise.resolve({ ...params, lang: language }),
      });
      expect(metadata.robots).toEqual({ index: false });
      expect(metadata.alternates).toMatchObject({
        canonical: privacyPath(language, app),
        languages: { de: '/de/datenschutz/' + app, en: '/en/privacy/' + app },
      });
    }
  );
}

it('keeps internal links local, development links on .test and product IDs explicit', () => {
  vi.stubEnv('NODE_ENV', 'development');
  expect(legalLinks('website', 'de')[1]).toMatchObject({
    href: '/de/datenschutz',
    external: false,
  });
  expect(legalLinks('teacherbuddy', 'en')[1]).toMatchObject({
    href: 'http://website.mrbubbles.test:3000/en/privacy/teacherbuddy',
    external: true,
  });
  expect(isLegalApp('constructor')).toBe(false);
  expect(isLegalApp('__proto__')).toBe(false);
});

it.each(['unknown', 'constructor', '__proto__'])(
  'refuses undeclared products like %s',
  async (app) => {
    await expect(
      generateMetadata({
        searchParams: Promise.resolve({}),
        params: Promise.resolve({ lang: 'de', slug: 'datenschutz', app }),
      })
    ).rejects.toThrow('404');
  }
);
