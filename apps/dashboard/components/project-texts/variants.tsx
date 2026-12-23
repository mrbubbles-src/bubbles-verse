'use client';

import type {
  ProjectLanguage,
  ProjectTranslation,
} from '@/lib/project-texts/contract';
import type { ProjectCopyField } from '@bubbles/website-content/project-copy';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

export function Variants({
  variants,
  index,
  select,
  language,
  copies,
  applyBoth,
  update,
}: {
  variants: ProjectTranslation[];
  index: number;
  select: (index: number) => void;
  language: ProjectLanguage;
  copies: ProjectTranslation;
  applyBoth: (choice: ProjectTranslation) => void;
  update: (field: ProjectCopyField, value: string) => void;
}) {
  const { t } = useCopy();

  const [replacing, confirm] = useState<{
    field: ProjectCopyField | 'both';
    previous: string;
  } | null>(null);
  const pair = variants[index];
  if (!pair) return null;
  const draft = copies[language];
  const choice = pair[language];
  const other = language === 'de' ? 'en' : 'de';
  const fields = ['featuredDescription', 'shortDescription'] as const;
  const current = JSON.stringify(copies);
  const differs = (['de', 'en'] as const).flatMap((lang) =>
    fields.flatMap((field) =>
      copies[lang][field] === pair[lang][field] ? [] : [copies[lang][field]]
    )
  );
  const confirmBoth =
    replacing?.field === 'both' && replacing.previous === current;
  function apply(field: ProjectCopyField, value: string) {
    update(field, value);
    confirm(null);
  }
  return (
    <div className="space-y-5">
      {variants.length > 1 && (
        <div
          role="group"
          aria-label={t('Textvariante')}
          className="flex flex-wrap gap-1">
          {variants.map((item, i) => (
            <Button
              key={item[language].featuredDescription + i}
              type="button"
              aria-pressed={i === index}
              variant={i === index ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => {
                select(i);
                confirm(null);
              }}>
              {i === 0 ? t('Variante A') : t('Variante B')}
            </Button>
          ))}
        </div>
      )}
      {fields.map((field) => {
        const value = choice[field];
        const label =
          field === 'featuredDescription'
            ? t('Langen Text übernehmen')
            : t('Kurztext übernehmen');
        const hasText = draft[field].trim().length > 0;
        const isCurrent = draft[field] === value;
        const warning =
          replacing?.field === field && replacing.previous === draft[field];
        return (
          <div key={field} className="space-y-2">
            <p className="text-sm font-semibold text-primary">
              {field === 'featuredDescription'
                ? t('Angepinnt')
                : t('Weitere Projekte')}
            </p>
            <p lang={language} className="leading-relaxed wrap-anywhere">
              {value}
            </p>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              <span className="mt-0.5 text-xs font-semibold">
                {other.toUpperCase()}
              </span>
              <span lang={other} className="min-w-0 wrap-anywhere">
                {pair[other][field]}
              </span>
            </p>
            {warning ? (
              <div
                className="space-y-2"
                role="group"
                aria-label={t('Text ersetzen')}>
                <p>{t('Den bisherigen Text in diesem Feld ersetzen?')}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => apply(field, value)}>
                    {t('Ersetzen')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => confirm(null)}>
                    {t('Behalten')}
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isCurrent}
                onClick={() =>
                  hasText
                    ? confirm({ field, previous: draft[field] })
                    : apply(field, value)
                }>
                {isCurrent ? t('Übernommen') : label}
              </Button>
            )}
          </div>
        );
      })}
      {confirmBoth ? (
        <div
          className="space-y-2"
          role="group"
          aria-label={t('Beide Sprachen ersetzen')}>
          <p>
            {t(
              'Vorhandene Entwürfe auf Deutsch und Englisch durch diese Variante ersetzen?'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                applyBoth(pair);
                confirm(null);
              }}>
              {t('Beide ersetzen')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => confirm(null)}>
              {t('Behalten')}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          disabled={!differs.length}
          className="h-auto min-h-10 max-w-full whitespace-normal"
          onClick={() => {
            if (differs.some((value) => value.trim()))
              confirm({ field: 'both', previous: current });
            else {
              applyBoth(pair);
              confirm(null);
            }
          }}>
          {differs.length
            ? t('Beide Sprachen übernehmen')
            : t('Beide Sprachen übernommen')}
        </Button>
      )}
    </div>
  );
}
