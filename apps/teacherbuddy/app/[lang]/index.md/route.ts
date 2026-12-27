import { brand, catalog } from '@/lib/social';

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
    const { '': home, ...tools } = catalog[language];
    const url = 'https://' + brand.host;
    return [
      `# [${brand.name}](${url}${href()})`,
      home.description,
      t(
        'Your classes and quizzes stay in this browser. Clearing site data removes them.'
      ),
      Object.entries(tools)
        .map(
          ([path, tool]) =>
            `- [${tool.title}](${url}${href('/' + path)}) · ${tool.description}`
        )
        .join('\n'),
    ].join('\n\n');
  });
}
