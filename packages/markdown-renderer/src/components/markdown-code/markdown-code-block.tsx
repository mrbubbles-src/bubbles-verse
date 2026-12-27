'use client';

import { useEffect, useState } from 'react';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { Separator } from '@bubbles/ui/components/shadcn/separator';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { codeToHtml } from 'shiki';

import { CopyCode } from './copy-code';

export type MarkdownCodeBlockProps = {
  code: string;
  filename?: string;
  language?: string;
};

/**
 * Extract the syntax-highlighted code body from Shiki's generated wrapper.
 *
 * @param html - Complete Shiki HTML output.
 * @returns Highlighted code split into display lines.
 */
function getHighlightedLines(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;

  const highlightedCode = template.content.querySelector('code')?.innerHTML;

  return (highlightedCode ?? '').split('\n');
}

/**
 * Normalize the language label shown in the code block header.
 *
 * @param language - Optional language id from EditorJS or MDX.
 * @returns Human-readable label for the header badge.
 */
function formatLanguageLabel(language: string, english: boolean) {
  if (language === 'plaintext') {
    return english ? 'Plain text' : 'Klartext';
  }

  return language.toUpperCase();
}

/**
 * Render syntax-highlighted code with line numbers and the shared copy action.
 *
 * @param props - Raw code plus optional language hint and file name.
 * @returns Highlighted Shiki block aligned with the repo Catppuccin themes.
 */
export function MarkdownCodeBlock({
  code,
  filename,
  language = 'plaintext',
}: MarkdownCodeBlockProps) {
  const [highlight, setHighlight] = useState<{
    code: string;
    language: string;
    lines: string[];
  } | null>(null);
  const highlightedLines =
    highlight?.code === code && highlight.language === language
      ? highlight.lines
      : null;

  useEffect(() => {
    let cancelled = false;

    void codeToHtml(code, {
      lang: language,
      themes: {
        dark: 'catppuccin-mocha',
        light: 'catppuccin-latte',
      },
      defaultColor: 'light-dark()',
    })
      .then((output) => {
        if (!cancelled)
          setHighlight({ code, language, lines: getHighlightedLines(output) });
      })
      .catch(() => {
        // Unknown grammars or unavailable chunks still leave readable, escaped text.
        if (!cancelled) setHighlight(null);
      });

    return () => {
      cancelled = true;
    };
  }, [code, language]);

  const languageLabel = formatLanguageLabel(
    language,
    useLanguage('de') === 'en'
  );

  return (
    <figure className="group my-4 min-w-0 overflow-hidden rounded-xs bg-ctp-latte-crust dark:bg-ctp-mocha-crust">
      <figcaption className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Badge
            variant="default"
            className="bg-primary/7 font-code text-primary uppercase">
            {languageLabel}
          </Badge>
          {filename ? (
            <>
              <Separator orientation="vertical" />
              <span className="truncate font-code text-sm text-primary">
                {filename}
              </span>
            </>
          ) : null}
        </div>
        <CopyCode code={code} className="opacity-70 hover:opacity-100" />
      </figcaption>
      <div className="px-1.5 pb-1.5">
        <pre className="overflow-x-auto rounded-xs bg-ctp-latte-base text-sm leading-6 dark:bg-ctp-mocha-base">
          {/* CodeCup's Prism scans language-* classes and replaces React's line nodes. */}
          <code
            data-language={language}
            className="block min-w-max py-4 pr-5 font-code">
            {(highlightedLines ?? code.split('\n')).map((line, index) => (
              <span key={`${index}-${line}`} className="line flex gap-4">
                <span
                  aria-hidden="true"
                  className="w-12 shrink-0 border-r border-border/50 pr-3 text-right text-muted-foreground tabular-nums select-none">
                  {index + 1}
                </span>
                {highlightedLines ? (
                  <span
                    dangerouslySetInnerHTML={{
                      __html: line || '&nbsp;',
                    }}
                  />
                ) : (
                  <span>{line || '\u00a0'}</span>
                )}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </figure>
  );
}
