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
    codeToHtml(code, { lang: language, theme: 'one-dark-pro' }),
  ]);

  // Extract the actual code from the <code> block
  const match = html.match(/<code[^>]*>([\s\S]*?)<\/code>/);
  const rawCode = match?.[1] || '';
  const lines = rawCode.split('\n');

  return (
    <pre className="bg-code-bg group relative overflow-x-auto rounded-md p-4 text-lg leading-relaxed">
      <CopyCode
        code={code}
        className="absolute top-2 right-2 z-10 opacity-0 transition-opacity duration-200 ease-in-out group-hover:opacity-100"
        aria-label={t('Code in die Zwischenablage kopieren')}
      />
      <code className="language-js font-code">
        {lines.map((line, i) => (
          <span key={i} className="line flex">
            <span className="pr-4 text-gray-500 select-none">{i + 1}</span>
            <span dangerouslySetInnerHTML={{ __html: line || '&nbsp;' }} />
          </span>
        ))}
      </code>
    </pre>
  );
}
