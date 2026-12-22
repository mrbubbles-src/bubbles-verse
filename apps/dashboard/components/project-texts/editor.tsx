'use client';

import type {
  ProjectLanguage,
  ProjectTextSource,
  ProjectTranslation,
} from '@/lib/project-texts/contract';
import type {
  ProjectCopy,
  ProjectCopyField,
} from '@bubbles/website-content/project-copy';

import { projectInputLimits } from '@/lib/project-texts/contract';

import { useId, useRef, useState } from 'react';

import Image from 'next/image';

import {
  Copy01Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldDescription, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Textarea } from '@bubbles/ui/shadcn/textarea';
import { measureProjectCopy } from '@bubbles/website-content/project-copy';

import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import { ProjectSuggestions } from './suggestions';

const empty: ProjectCopy = { featuredDescription: '', shortDescription: '' };
const labels = {
  featuredDescription: 'Angepinnt',
  shortDescription: 'Weitere Projekte',
};

function CopyField({
  name,
  title,
  value,
  change,
}: {
  name: ProjectCopyField;
  title: string;
  value: string;
  change: (v: string) => void;
}) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [copyResult, setCopyResult] = useState<{
    value: string;
    message: string;
  }>();
  const { length, limit, valid } = measureProjectCopy(
    name,
    value,
    title.trim()
  );
  const invalid = value.length > 0 && (!valid || value.includes('{mascot}'));
  const long = name === 'featuredDescription';
  const label = labels[name];
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopyResult({ value, message: 'Kopiert' });
    } catch {
      // The local HTTP .test origin has no Clipboard API in a standard browser.
      if (field.current?.value !== value) return;
      field.current.focus();
      field.current.select();
      setCopyResult({
        value,
        message:
          'Text markiert. Kopiere ihn über das Menü, mit ⌘C oder Strg+C.',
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
            ? 'Was macht das Projekt für dich besonders?'
            : 'Die Kurzfassung für die Projektliste'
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
            ? value.includes('{mascot}')
              ? 'Bitte schreib den Namen des Maskottchens aus.'
              : length > limit
                ? 'Bitte um ' + (length - limit) + ' Zeichen kürzen.'
                : 'Bitte gib einen Text ein.'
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
          aria-label={label + ' kopieren'}>
          <HugeiconsIcon icon={Copy01Icon} data-icon="inline-start" />
          Kopieren
        </Button>
      </div>
    </Field>
  );
}

/** Keep drafts in this tab only. Applying a suggestion is always an explicit field-level action. */
export function ProjectTextEditor({
  sources,
}: {
  sources: readonly ProjectTextSource[];
}) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState<ProjectLanguage>('de');
  const [copies, setCopies] = useState<ProjectTranslation>({
    de: empty,
    en: empty,
  });
  const [busy, setBusy] = useState(false);
  const draft = copies[language];
  function update(field: ProjectCopyField, value: string) {
    setCopies((previous) => ({
      ...previous,
      [language]: { ...previous[language], [field]: value },
    }));
  }

  return (
    <section className="flex min-w-0 flex-col gap-7 lg:gap-10">
      <header className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Projekttexte
          </h1>
          <p className="max-w-prose text-pretty text-muted-foreground">
            Eine ausführliche und eine kurze Fassung für deine Website.
          </p>
        </div>
        <div
          className="inline-flex shrink-0 gap-1 rounded-lg bg-card p-1"
          role="group"
          aria-label="Textsprache">
          {(['de', 'en'] as const).map((lang) => (
            <Button
              key={lang}
              type="button"
              variant={language === lang ? 'secondary' : 'ghost'}
              className="min-w-24"
              disabled={busy}
              onClick={() => setLanguage(lang)}
              aria-pressed={language === lang}>
              {lang === 'de' ? 'Deutsch' : 'Englisch'}
            </Button>
          ))}
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-8 xl:grid-cols-2 xl:gap-12">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-center gap-4">
            <Image
              unoptimized
              src={Orbit}
              alt=""
              className="size-16 shrink-0 object-contain sm:size-20"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">Deine Idee</h2>
              <p className="max-w-prose text-pretty text-muted-foreground">
                Was hast du gebaut und wofür? Ein paar Stichpunkte reichen.
              </p>
            </div>
          </div>
          <Field>
            <FieldLabel htmlFor="project-title" className="text-base">
              Projektname
            </FieldLabel>
            <Input
              id="project-title"
              placeholder="z. B. It Counts"
              value={title}
              disabled={busy}
              maxLength={projectInputLimits.title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-11 md:text-base"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-notes" className="text-base">
              Stichpunkte
            </FieldLabel>
            <Textarea
              id="project-notes"
              className="min-h-32 resize-y p-3 leading-relaxed md:text-base"
              rows={4}
              maxLength={projectInputLimits.notes}
              placeholder="Ich wollte, dass auch ein kurzer Spaziergang zählt. Dotty macht dabei Mut."
              value={notes}
              disabled={busy}
              onChange={(e) => setNotes(e.target.value)}
            />
            <FieldDescription>
              Für beide Sprachen verwendest du dieselben Notizen.
            </FieldDescription>
          </Field>
          {sources.length > 0 && (
            <ProjectSuggestions
              key={sources.join('-')}
              sources={sources}
              title={title}
              notes={notes}
              language={language}
              copies={copies}
              applyBoth={setCopies}
              update={update}
              busy={busy}
              setBusy={setBusy}
            />
          )}
        </div>
        <section className="dashboard-studio-panel flex min-w-0 flex-col gap-5 p-4 sm:p-6 xl:sticky xl:top-28 xl:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-xl font-semibold wrap-anywhere">
              <HugeiconsIcon
                icon={PencilEdit01Icon}
                className="size-5 shrink-0 text-primary"
              />
              {title.trim() || 'Dein Entwurf'}
            </h2>
            <span className="font-medium text-primary">
              {language === 'de' ? 'Deutsch' : 'Englisch'}
            </span>
          </div>
          <p className="text-pretty text-muted-foreground">
            Beim Sprachwechsel bleiben beide Fassungen erhalten.
          </p>
          <CopyField
            key={language + '-featured'}
            title={title}
            name="featuredDescription"
            value={draft.featuredDescription}
            change={(value) => update('featuredDescription', value)}
          />
          <CopyField
            key={language + '-short'}
            title={title}
            name="shortDescription"
            value={draft.shortDescription}
            change={(value) => update('shortDescription', value)}
          />
          <p className="text-sm text-muted-foreground">
            Nur in diesem Tab. Kopiere deine Texte, bevor du die Seite verlässt.
          </p>
        </section>
      </div>
    </section>
  );
}
