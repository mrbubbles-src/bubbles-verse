'use client';

import type { ProjectLocale } from '@bubbles/website-content/projects';
import type { SectionDraft } from '@bubbles/website-content/sections';

import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Textarea } from '@bubbles/ui/shadcn/textarea';
import {
  defaultHomeTexts,
  homeTextLimits,
} from '@bubbles/website-content/home-copy';

import { useCopy } from '@/i18n/client';

type HomeDraft = Extract<SectionDraft, { kind: 'intro' }>;

export function HomeFields({
  draft,
  language,
  change,
}: {
  draft: HomeDraft;
  language: ProjectLocale;
  change: (draft: HomeDraft) => void;
}) {
  const { t } = useCopy();

  const copy = { ...defaultHomeTexts[language], ...draft.copy[language] };
  function set(field: keyof typeof copy, value: string) {
    change({
      ...draft,
      copy: { ...draft.copy, [language]: { ...copy, [field]: value } },
    });
  }
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="intro-greeting">{t('Begrüßung')}</FieldLabel>
        <Input
          lang={language}
          id="intro-greeting"
          value={copy.greeting}
          maxLength={homeTextLimits.greeting}
          onChange={(event) => set('greeting', event.target.value)}
        />
        <FieldDescription>
          {t('Darunter steht dein Name „Manuel.“')}
        </FieldDescription>
      </Field>
      <div className="space-y-2">
        <div className="grid gap-3 sm:grid-cols-2">
          {(['city', 'country'] as const).map((field) => (
            <Field key={field}>
              <FieldLabel htmlFor={'intro-' + field}>
                {field === 'city' ? t('Ort') : t('Land')}
              </FieldLabel>
              <Input
                id={'intro-' + field}
                lang={language}
                value={copy[field]}
                maxLength={homeTextLimits[field]}
                onChange={(e) => set(field, e.target.value)}
              />
            </Field>
          ))}
        </div>
        <FieldDescription>
          {t(
            'Steht unter deinem Foto. Die Anschrift im Impressum bleibt unverändert.'
          )}
        </FieldDescription>
      </div>
      {(['hero', 'family'] as const).map((field) => (
        <Field key={field}>
          <FieldLabel htmlFor={'intro-' + field}>
            {field === 'hero'
              ? t('Kurzvorstellung')
              : t('Einleitung zum Bubbles-Verse')}
          </FieldLabel>
          <Textarea
            id={'intro-' + field}
            lang={language}
            value={copy[field]}
            className="min-h-28"
            maxLength={homeTextLimits[field]}
            onChange={(event) => set(field, event.target.value)}
          />
          <FieldDescription>
            {field === 'family' &&
              t('Erscheint mit dem ersten veröffentlichten Maskottchen.') + ' '}
            {copy[field].length} / {homeTextLimits[field]} {t('Zeichen')}
          </FieldDescription>
        </Field>
      ))}
    </FieldGroup>
  );
}

export function HomePreview({
  draft,
  language,
}: {
  draft: HomeDraft;
  language: ProjectLocale;
}) {
  const { greeting, hero, family, city, country } = {
    ...defaultHomeTexts[language],
    ...draft.copy[language],
  };
  return (
    <div lang={language} className="flex flex-col gap-6 wrap-anywhere">
      <div className="flex flex-col gap-3">
        <h3 className="font-heading text-3xl leading-tight font-bold">
          {greeting}
          <br />
          <span className="text-primary">Manuel.</span>
        </h3>
        <p className="leading-relaxed">{hero}</p>
        <p className="text-sm text-muted-foreground">
          {[city, country].filter(Boolean).join(', ')}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="font-heading text-xl font-bold">
          {language === 'de' ? 'Das Bubbles-Verse' : 'The Bubbles-Verse'}
        </h3>
        <p className="leading-relaxed text-muted-foreground">{family}</p>
      </div>
    </div>
  );
}
