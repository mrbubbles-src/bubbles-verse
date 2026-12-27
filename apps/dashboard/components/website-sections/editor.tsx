'use client';

import type { ProjectTextSource } from '@/lib/project-texts/contract';
import type { SectionRecord } from '@/lib/website-sections/contract';
import type {
  ProjectLocale,
  ProjectStage,
} from '@bubbles/website-content/projects';
import type { SectionDraft } from '@bubbles/website-content/sections';
import type { Ref } from 'react';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { defaultHomeTexts } from '@bubbles/website-content/home-copy';
import { sectionDraft, sectionIssue } from '@bubbles/website-content/sections';

import { OrbitPanel } from '@/components/project-texts/suggestions';
import { sectionGroups } from '@/components/project-texts/translation';
import { useCopy } from '@/i18n/client';
import { CareerFields, newPosition } from './career-fields';
import { HomeFields, HomePreview } from './home-fields';
import { WebsiteImageUpload } from './image-upload';
import { MascotArtwork, MascotFields } from './mascot-fields';
import { PublicationActions } from './publication-actions';

type Props = {
  sources?: readonly ProjectTextSource[];
  record?: SectionRecord;
  kind: SectionDraft['kind'];
  stage: ProjectStage;
  website: string;
  nextOrder: number;
  heading: Ref<HTMLHeadingElement>;
  onBack: () => void;
  onChange: (result: SectionRecord) => void;
};

function blank(kind: Props['kind'], order: number): SectionDraft {
  if (kind === 'intro') return { kind, order: 1, copy: defaultHomeTexts };
  if (kind === 'mascot') {
    const text = { line: '', story: '' };
    return {
      kind,
      order,
      name: '',
      copy: { de: { ...text }, en: { ...text } },
    };
  }
  if (kind === 'organization') {
    const text = { periodLabel: '', summary: '' };
    return {
      kind,
      order,
      companyName: '',
      copy: { de: { ...text }, en: { ...text } },
      positions: [newPosition([])],
    };
  }
  const text = { periodLabel: '', title: '', description: '' };
  return { kind, order, copy: { de: { ...text }, en: { ...text } } };
}

function title(draft: SectionDraft, language: ProjectLocale) {
  if (draft.kind === 'intro') return 'Startseitentexte';
  if (draft.kind === 'mascot') return draft.name;
  if (draft.kind === 'organization') return draft.companyName;
  return draft.copy[language].title;
}

function incomplete(draft: SectionDraft) {
  if (!Number.isInteger(draft.order) || draft.order < 1 || draft.order > 9999)
    return 'Wähle eine Reihenfolge zwischen 1 und 9999.';
  if (draft.kind === 'mascot' && !draft.name.trim())
    return 'Gib dem Maskottchen einen Namen.';
  if (draft.kind === 'organization') {
    if (!draft.companyName.trim()) return 'Gib den Namen der Organisation ein.';
    const failed = sectionDraft.safeParse(draft).error?.issues[0]?.path;
    if (failed?.[0] === 'companyWebsite')
      return 'Verwende einen vollständigen Link mit https://.';
    if (failed?.[0] === 'positions' && typeof failed[1] === 'number')
      return (
        'Prüfe das Datum für Rolle ' + (failed[1] + 1) + ' (MM.JJJJ oder JJJJ).'
      );
  }
  return 'Prüfe die Länge deiner Eingaben.';
}

function Preview({
  draft,
  language,
  website,
}: {
  draft: SectionDraft;
  language: ProjectLocale;
  website: string;
}) {
  const de = language === 'de';
  const empty = de
    ? 'Hier erscheint dein Text.'
    : 'Your text will appear here.';
  if (draft.kind === 'intro')
    return <HomePreview draft={draft} language={language} />;
  const label = title(draft, language);
  if (draft.kind === 'mascot')
    return (
      <div lang={language} className="space-y-3 wrap-anywhere">
        <div className="relative mx-auto flex h-40 items-center justify-center sm:h-52">
          <span className="absolute inset-6 rounded-full bg-primary/10 blur-2xl" />
          <MascotArtwork
            website={website}
            image={draft.image}
            alt={
              draft.copy[language].alt?.trim() ||
              draft.name.trim() ||
              (language === 'de' ? 'Maskottchen' : 'Mascot')
            }
          />
        </div>
        <h3 className="text-center font-heading text-xl font-semibold text-primary">
          {label || (de ? 'Dein Maskottchen' : 'Your mascot')}
        </h3>
        <strong className="block font-heading text-lg font-semibold">
          {draft.copy[language].line}
        </strong>
        <p className="leading-relaxed whitespace-pre-line">
          {draft.copy[language].story || empty}
        </p>
      </div>
    );
  return (
    <div lang={language} className="space-y-4 wrap-anywhere">
      <div className="space-y-1">
        <p className="text-sm font-medium text-primary">
          {draft.copy[language].periodLabel}
        </p>
        <h3 className="font-heading text-xl font-semibold">
          {label || (de ? 'Deine Station' : 'Your milestone')}
        </h3>
        {draft.kind === 'organization' && (
          <p className="text-muted-foreground">
            {draft.copy[language].summary}
          </p>
        )}
      </div>
      {draft.kind === 'milestone' ? (
        <p className="leading-relaxed whitespace-pre-line">
          {draft.copy[language].description || empty}
        </p>
      ) : (
        <ol className="flex flex-col gap-5">
          {draft.positions.map(
            ({ id, copy, employmentPeriod: { start, end } }) => (
              <li
                className="space-y-1 border-s-2 border-primary/40 ps-4"
                key={id}>
                <h4 className="font-semibold">
                  {copy[language].title || (de ? 'Neue Rolle' : 'New role')}
                </h4>
                {start && (
                  <p className="text-sm text-muted-foreground">
                    {start} – {end || (de ? 'Heute' : 'Present')}
                  </p>
                )}
                <p className="leading-relaxed whitespace-pre-line">
                  {copy[language].description || empty}
                </p>
              </li>
            )
          )}
        </ol>
      )}
    </div>
  );
}

const noSources: readonly ProjectTextSource[] = [];

export function SectionEditor({
  sources = noSources,
  record,
  kind,
  stage,
  website,
  nextOrder,
  heading,
  onBack,
  onChange,
}: Props) {
  const { t, language: uiLanguage } = useCopy();

  const [selectedRole, setSelectedRole] = useState<string>();
  const [initial] = useState(() => record?.draft ?? blank(kind, nextOrder));
  const [draft, setDraft] = useState(initial);
  const [language, setLanguage] = useState<ProjectLocale>('de');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState(false);
  const busy = saving || uploading || working;
  const parsed = sectionDraft.safeParse(draft);
  const baseline = record?.draft ?? initial;
  const changed =
    JSON.stringify(parsed.data ?? draft) !==
    JSON.stringify(sectionDraft.safeParse(baseline).data ?? baseline);
  const issue = parsed.success ? sectionIssue(parsed.data) : incomplete(draft);
  const mascot = kind === 'mascot';
  const home = kind === 'intro';
  const sectionName = home
    ? t('Startseite und Bubbles-Verse')
    : mascot
      ? uiLanguage === 'en'
        ? 'Mascot'
        : t('Maskottchen')
      : kind === 'milestone'
        ? t('Persönliche Station')
        : t('Beruf oder Ausbildung');
  const displayName = (item: SectionDraft) =>
    home
      ? t('Startseitentexte')
      : title(item, uiLanguage) ||
        title(item, uiLanguage === 'de' ? 'en' : 'de') ||
        sectionName;
  const name = displayName(draft);
  return (
    <section className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1
            ref={heading}
            tabIndex={-1}
            className="scroll-mt-32 font-heading text-2xl font-semibold tracking-tight wrap-anywhere outline-none sm:text-3xl">
            {home
              ? t('Startseitentexte')
              : record
                ? displayName(record.draft)
                : mascot
                  ? t('Neues Maskottchen')
                  : t('Neue Station')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {stage === 'development' ? t('Entwicklung') : t('Produktion')} ·{' '}
            {sectionName}
          </p>
        </div>
        <div
          className="inline-flex shrink-0 gap-1 rounded-lg bg-card p-1"
          role="group"
          aria-label={t('Textsprache')}>
          {(['de', 'en'] as const).map((lang) => (
            <Button
              type="button"
              size="sm"
              key={lang}
              disabled={busy}
              aria-pressed={language === lang}
              variant={language === lang ? 'default' : 'ghost'}
              onClick={() => setLanguage(lang)}>
              {lang === 'de' ? t('Deutsch') : t('Englisch')}
            </Button>
          ))}
        </div>
      </header>
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-9">
        <legend className="sr-only">
          {sectionName} {t('auf')}{' '}
          {language === 'de' ? t('Deutsch') : t('Englisch')}
        </legend>
        <FieldGroup className="min-w-0">
          {draft.kind === 'intro' ? (
            <HomeFields draft={draft} language={language} change={setDraft} />
          ) : draft.kind === 'mascot' ? (
            <MascotFields draft={draft} language={language} change={setDraft} />
          ) : (
            <CareerFields
              selected={selectedRole}
              select={setSelectedRole}
              draft={draft}
              language={language}
              change={setDraft}
            />
          )}
          {sources.length > 0 && (
            <OrbitPanel
              key={sources.join('-')}
              sources={sources}
              groups={sectionGroups(
                draft,
                setDraft,
                selectedRole,
                setSelectedRole
              )}
              language={language}
              changeLanguage={setLanguage}
              busy={busy}
              setBusy={setWorking}
            />
          )}
          {draft.kind !== 'intro' && (
            <Field>
              <FieldLabel htmlFor="website-order">
                {t('Reihenfolge')}
              </FieldLabel>
              <Input
                id="website-order"
                type="number"
                inputMode="numeric"
                min={1}
                max={9999}
                value={draft.order || ''}
                onChange={(e) =>
                  setDraft({ ...draft, order: Number(e.target.value) })
                }
              />
              <FieldDescription>
                {t('Kleinere Zahlen stehen weiter vorne.')}
                {mascot
                  ? t(' Das erste Maskottchen ist beim Laden ausgewählt.')
                  : ''}
              </FieldDescription>
            </Field>
          )}
        </FieldGroup>
        <div className="dashboard-studio-panel min-w-0 space-y-5 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-semibold">
              {t('Vorschau')}
            </h2>
            <span className="text-sm text-muted-foreground">
              {language === 'de' ? t('Deutsch') : t('Englisch')}
            </span>
          </div>
          <Preview draft={draft} language={language} website={website} />
          {home && stage === 'development' && (
            <a
              className="inline-flex text-sm font-medium underline underline-offset-4"
              href={website + '/' + language + '/empty-preview'}
              target="_blank"
              rel="noopener noreferrer">
              {t('Ersten Start ohne Inhalte ansehen')}
            </a>
          )}
          {draft.kind === 'mascot' && (
            <WebsiteImageUpload
              target="mascots"
              image={draft.image}
              uploading={uploading}
              onUploading={setUploading}
              onChange={(image) => setDraft({ ...draft, image })}
            />
          )}
        </div>
      </fieldset>
      <PublicationActions
        section={home ? 'texts' : mascot ? 'mascots' : 'career'}
        stage={stage}
        record={record}
        busy={busy}
        setSaving={setSaving}
        changed={changed}
        validated={parsed.data}
        websiteHref={
          website +
          '/' +
          language +
          (home
            ? ''
            : '#' + (mascot ? (record?.id ?? 'bubbles-verse') : 'werdegang'))
        }
        title={name}
        issue={issue}
        onBack={onBack}
        onChange={(result: SectionRecord) => {
          setDraft(result.draft);
          onChange(result);
        }}
      />
    </section>
  );
}
