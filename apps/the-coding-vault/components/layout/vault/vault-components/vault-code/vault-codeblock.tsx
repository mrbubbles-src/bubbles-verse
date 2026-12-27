import { codeToHtml } from 'shiki';

import CopyCode from '@/components/layout/vault/vault-components/vault-code/copy-code';
import { getCopy } from '@/i18n/server';

type Props = {
  code: string;
  language?: string;
};

export default async function VaultCodeBlock({
  code,
  language = 'plaintext',
}: Props) {
  const [{ t }, html] = await Promise.all([
    getCopy(),
    codeToHtml(code, {
      lang: language,
      themes: { dark: 'catppuccin-mocha', light: 'catppuccin-latte' },
      defaultColor: 'light-dark()',
    }),
  ]);

  // Extract the actual code from the <code> block
  const match = html.match(/<code[^>]*>([\s\S]*?)<\/code>/);
  const rawCode = match?.[1] || '';
  const lines = rawCode.split('\n');

  return (
    <pre className="group relative my-4 overflow-x-auto rounded-xs bg-card p-4 text-sm leading-6">
      <CopyCode
        code={code}
        className="absolute top-2 right-2 z-10 opacity-70 transition-opacity duration-200 ease-in-out group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={t('Code in die Zwischenablage kopieren')}
      />
      <code className="block min-w-max pr-8 font-code" data-language={language}>
        {lines.map((line, i) => (
          <span key={i} className="line flex gap-4">
            <span
              aria-hidden="true"
              className="w-9 shrink-0 pr-2 text-right text-muted-foreground tabular-nums select-none">
              {i + 1}
            </span>
            <span dangerouslySetInnerHTML={{ __html: line || '&nbsp;' }} />
          </span>
        ))}
      </code>
    </pre>
  );
}
