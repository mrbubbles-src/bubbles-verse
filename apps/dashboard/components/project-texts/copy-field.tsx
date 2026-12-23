'use client';

import type { ProjectCopyField } from '@bubbles/website-content/project-copy';

import { useId, useRef, useState } from 'react';

import { Copy01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldDescription, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Textarea } from '@bubbles/ui/shadcn/textarea';
import { measureProjectCopy } from '@bubbles/website-content/project-copy';

import { useCopy } from '@/i18n/client';

const labels = {
  featuredDescription: 'Angepinnt',
  shortDescription: 'Weitere Projekte',
};

export function CopyField({
  name,
  title,
  mascot,
  value,
  change,
}: {
  name: ProjectCopyField;
  title: string;
  mascot?: string;
  value: string;
  change: (v: string) => void;
}) {
  const { t, label: translate } = useCopy();

  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [copyResult, setCopyResult] = useState<{
    value: string;
    message: string;
  }>();
  const { length, limit, valid } = measureProjectCopy(
    name,
    value,
    mascot ?? title.trim()
  );
  const missingMascot = value.includes('{mascot}') && !mascot;
  const fallbackTooLong = Boolean(
    mascot &&
    value.includes('{mascot}') &&
    !measureProjectCopy(name, value, title.trim()).valid
  );
  const invalid =
    value.length > 0 && (!valid || missingMascot || fallbackTooLong);
  const long = name === 'featuredDescription';
  const label = translate(labels[name]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopyResult({ value, message: t('Kopiert') });
    } catch {
      // The local HTTP .test origin has no Clipboard API in a standard browser.
      if (field.current?.value !== value) return;
      field.current.focus();
      field.current.select();
      setCopyResult({
        value,
        message: t(
          'Text markiert. Kopiere ihn über das Menü, mit ⌘C oder Strg+C.'
        ),
      });
    }
  }

  return (
    <Field data-invalid={invalid || undefined} className="gap-2">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id} className="text-base">
          {label}
        </FieldLabel>
        <span
          className="text-sm text-muted-foreground tabular-nums"
          id={id + '-count'}>
          {length} / {limit}
        </span>
      </div>
      <Textarea
        ref={field}
        id={id}
        rows={long ? 4 : 2}
        value={value}
        placeholder={
          long
            ? t('Was macht das Projekt für dich besonders?')
            : t('Die Kurzfassung für die Projektliste')
        }
        onChange={(event) => {
          change(event.target.value);
          setCopyResult(undefined);
        }}
        aria-invalid={invalid}
        aria-describedby={id + '-count ' + id + '-message'}
        className="resize-y bg-background/70 p-3 leading-relaxed md:text-base dark:bg-background/65"
      />
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-1">
        <FieldDescription
          aria-live="polite"
          id={id + '-message'}
          className={invalid ? 'text-destructive' : ''}>
          {invalid
            ? missingMascot
              ? t('Wähle ein Maskottchen oder schreib den Namen aus.')
              : fallbackTooLong && valid
                ? t('Der Text ist mit dem Projektnamen als Ersatz zu lang.')
                : length > limit
                  ? length - limit === 1
                    ? t('Bitte um 1 Zeichen kürzen.')
                    : t('Bitte um {0} Zeichen kürzen.', length - limit)
                  : t('Bitte gib einen Text ein.')
            : copyResult?.value === value
              ? copyResult.message
              : null}
        </FieldDescription>
        <Button
          type="button"
          className="ml-auto"
          variant="ghost"
          size="sm"
          disabled={!valid || invalid}
          onClick={copy}
          aria-label={label + t(' kopieren')}>
          <HugeiconsIcon icon={Copy01Icon} data-icon="inline-start" />
          {t('Kopieren')}
        </Button>
      </div>
    </Field>
  );
}
