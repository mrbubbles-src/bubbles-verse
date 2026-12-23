import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

import { isLegalApp, legalApps, privacyPath } from '@bubbles/footer/legal';

import { Privacy } from '@/components/legal/privacy';
import { legalPageFor, noticeMetadata, paths } from '@/data/languages';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

type AppNoticeProps = PageProps<'/[lang]/[slug]/[app]'>;

/** Only published product IDs are valid. No arbitrary product names or external URLs. */
export function generateStaticParams({ params }: { params: { lang: string } }) {
  const language = routeLanguage(params.lang);
  const slug = paths[language].privacy.slice(paths[language].home.length + 1);
  return Object.keys(legalApps).map((app) => ({ slug, app }));
}

async function resolveNotice(params: AppNoticeProps['params']) {
  const { lang, slug, app } = await params;
  const language = routeLanguage(lang);
  if (!isLegalApp(app) || legalPageFor(language, slug) !== 'privacy')
    notFound();
  return { language, app };
}

export async function generateMetadata({
  params,
}: AppNoticeProps): Promise<Metadata> {
  const { language, app } = await resolveNotice(params);
  const { footer } = await getDictionary(language);
  return {
    ...noticeMetadata(
      language,
      footer.privacy + ' · ' + legalApps[app],
      privacyPath(language, app)
    ),
    alternates: {
      canonical: privacyPath(language, app),
      languages: {
        de: privacyPath('de', app),
        en: privacyPath('en', app),
        'x-default': privacyPath('de', app),
      },
    },
  };
}

export default async function Page({ params }: AppNoticeProps) {
  const { language, app } = await resolveNotice(params);
  return <Privacy language={language} app={app} />;
}
