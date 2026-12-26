import { brand, library, translatedPage } from '@/lib/social';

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
    const page = translatedPage(library, language);
    const url = 'https://' + brand.host;
    return [
      `# [${brand.name}](${url}${href()})`,
      page.description,
      `[${page.title}](${url}${href('/vault')})`,
      t('Die Beiträge bleiben in ihrer Originalsprache.'),
    ].join('\n\n');
  });
}
