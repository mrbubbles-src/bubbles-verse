import { brand, catalog } from '@/lib/social';
import { XP_TIERS } from '@/lib/xp';

import { appGuide } from '@bubbles/ui/lib/app-guide';
import { languageParams } from '@bubbles/ui/lib/languages';

import { copy } from '@/i18n/copy';

export function generateStaticParams() {
  return [...languageParams];
}

export const dynamic = 'force-static';
export const dynamicParams = false;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ lang: string }> }
) {
  const { lang } = await params;
  return appGuide(lang, (language) => {
    const { t, href } = copy[language];
    const pages = catalog[language];
    const url = 'https://' + brand.host;
    return [
      `# [${brand.name}](${url}${href()})`,
      pages[''].description,
      t('Activity and progress are stored in this browser.'),
      '## ' + t('How XP Works'),
      t(
        'Daily cap: 5 XP at 30+ minutes. Multiple logs per day are aggregated.'
      ),
      [...XP_TIERS]
        .reverse()
        .map(({ minimumMinutes, xp }) => `- ${minimumMinutes}+ min → ${xp} XP`)
        .join('\n'),
      `[${pages.about.title}](${url}${href('/about')}) · ${pages.about.description}`,
    ].join('\n\n');
  });
}
