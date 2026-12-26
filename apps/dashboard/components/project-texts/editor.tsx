'use client';

import type { EditingProject } from '@/components/website-projects/workspace';
import type {
  ProjectLanguage,
  ProjectTextSource,
} from '@/lib/project-texts/contract';
import type {
  ProjectCopy,
  ProjectCopyField,
} from '@bubbles/website-content/project-copy';
import type { ProjectDraft } from '@bubbles/website-content/projects';
import type { Ref } from 'react';

import { projectInputLimits } from '@/lib/project-texts/contract';

import { useState } from 'react';

import Image from 'next/image';

import { HugeiconsIcon, PencilEdit01Icon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldDescription, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Textarea } from '@bubbles/ui/shadcn/textarea';

import { ProjectActions } from '@/components/website-projects/project-actions';
import { ProjectDetails } from '@/components/website-projects/project-details';
import { ProjectMedia } from '@/components/website-projects/project-media';
import { useCopy } from '@/i18n/client';
import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import { CopyField } from './copy-field';
import { OrbitPanel } from './suggestions';
import { projectGroup } from './translation';

const empty: ProjectCopy = { featuredDescription: '', shortDescription: '' };

function emptyProject(workspace?: EditingProject): ProjectDraft {
  const maxOrder = Math.max(
    0,
    ...(workspace?.rows
      .filter((row) => row.publishedPin === null)
      .map((row) => Math.max(row.publishedOrder ?? 0, row.draft.order)) ?? [])
  );
  return {
    title: '',
    copy: { de: empty, en: empty },
    alt: { de: '', en: '' },
    order: Math.min(9999, maxOrder + 1),
  };
}

/** With storage disabled the same controls still work as a private in-tab writing tool. */
export function ProjectTextEditor({
  sources,
  workspace,
  headingRef,
}: {
  headingRef?: Ref<HTMLHeadingElement>;
  sources: readonly ProjectTextSource[];
  workspace?: EditingProject;
}) {
  const { t } = useCopy();

  const [initial] = useState(
    () => workspace?.record?.draft ?? emptyProject(workspace)
  );
  const [data, setData] = useState(initial);
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState<ProjectLanguage>('de');
  const [working, setWorking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = working || uploading || saving;
  const { title, copy: copies } = data;
  const draft = copies[language];
  const mascots = workspace?.mascots ?? [];
  const mascotName = mascots.find((item) => item.id === data.mascotId)?.name;
  function change(patch: Partial<ProjectDraft>) {
    setData((previous) => ({ ...previous, ...patch }));
  }
  function update(field: ProjectCopyField, value: string) {
    setData((previous) => ({
      ...previous,
      copy: {
        ...previous.copy,
        [language]: { ...previous.copy[language], [field]: value },
      },
    }));
  }
  const languages = (
    <div
      className="inline-flex shrink-0 gap-1 rounded-lg bg-card p-1"
      role="group"
      aria-label={t('Textsprache')}>
      {(['de', 'en'] as const).map((lang) => (
        <Button
          key={lang}
          type="button"
          variant={language === lang ? 'secondary' : 'ghost'}
          className="min-w-24"
          disabled={busy}
          onClick={() => setLanguage(lang)}
          aria-pressed={language === lang}>
          {lang === 'de' ? t('Deutsch') : t('Englisch')}
        </Button>
      ))}
    </div>
  );
  const name = (
    <Field>
      <FieldLabel htmlFor="project-title" className="text-base">
        {t('Projektname')}
      </FieldLabel>
      <Input
        id="project-title"
        placeholder={t('z. B. It Counts')}
        value={title}
        disabled={busy}
        maxLength={projectInputLimits.title}
        onChange={(e) => change({ title: e.target.value })}
        className="h-11 md:text-base"
      />
    </Field>
  );
  const ideas = (
    <>
      {' '}
      <Field>
        <FieldLabel htmlFor="project-notes" className="text-base">
          {t('Stichpunkte')}
        </FieldLabel>
        <Textarea
          id="project-notes"
          className="min-h-32 resize-y p-3 leading-relaxed md:text-base"
          rows={4}
          maxLength={projectInputLimits.notes}
          placeholder={t(
            'Ich wollte, dass auch ein kurzer Spaziergang zählt. Dotty macht dabei Mut.'
          )}
          value={notes}
          disabled={busy}
          onChange={(e) => setNotes(e.target.value)}
        />
        <FieldDescription>
          {workspace
            ? t(
                'Die Notizen bleiben nach dem Speichern des Projekts nur in diesem Tab.'
              )
            : t('Für beide Sprachen verwendest du dieselben Notizen.')}
        </FieldDescription>
      </Field>
    </>
  );
  const fields = (
    <>
      {' '}
      <CopyField
        key={language + '-featured'}
        title={title}
        mascot={mascotName}
        name="featuredDescription"
        value={draft.featuredDescription}
        change={(value) => update('featuredDescription', value)}
      />
      <CopyField
        key={language + '-short'}
        title={title}
        mascot={mascotName}
        name="shortDescription"
        value={draft.shortDescription}
        change={(value) => update('shortDescription', value)}
      />
      {sources.length > 0 && (
        <OrbitPanel
          key={sources.join('-')}
          sources={sources}
          groups={[projectGroup(data, mascotName, setData)]}
          language={language}
          changeLanguage={setLanguage}
          busy={busy}
          setBusy={setWorking}
          suggestions={{
            title,
            notes,
            copies,
            applyBoth: (copy) => change({ copy }),
            update,
            notesInput: workspace ? ideas : undefined,
          }}
        />
      )}
    </>
  );
  if (workspace) {
    return (
      <section className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="scroll-mt-32 font-heading text-2xl font-semibold tracking-tight outline-none sm:text-3xl">
              {workspace.record ? t('Projekt bearbeiten') : t('Neues Projekt')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {workspace.stage === 'development'
                ? t('Entwicklung · Nur auf deiner lokalen Website')
                : t('Produktion · Öffentliche Website')}
            </p>
          </div>
          {languages}
        </header>
        <fieldset
          disabled={busy}
          className="grid min-w-0 items-start gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:gap-10">
          <div className="flex min-w-0 flex-col gap-5">
            {name}

            {fields}
            <ProjectDetails
              mascots={mascots}
              draft={data}
              change={change}
              id={workspace.record?.id}
              rows={workspace.rows}
            />
          </div>
          <div className="min-w-0 xl:top-24 xl:[@media(min-height:60rem)]:sticky">
            <ProjectMedia
              mascotName={mascotName}
              draft={data}
              language={language}
              website={workspace.website}
              change={change}
              uploading={uploading}
              onUploading={setUploading}
            />
          </div>
        </fieldset>
        <ProjectActions
          language={language}
          workspace={{
            ...workspace,
            onChange: (record) => {
              setData(record.draft);
              workspace.onChange(record);
            },
          }}
          draft={data}
          initial={initial}
          busy={busy}
          setSaving={setSaving}
        />
      </section>
    );
  }
  return (
    <section className="flex min-w-0 flex-col gap-7 lg:gap-10">
      <header className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {t('Projekttexte')}
          </h1>
          <p className="max-w-prose text-pretty text-muted-foreground">
            {t('Eine ausführliche und eine kurze Fassung für deine Website.')}
          </p>
        </div>
        {languages}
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
              <h2 className="text-xl font-semibold">{t('Deine Idee')}</h2>
              <p className="max-w-prose text-pretty text-muted-foreground">
                {t(
                  'Was hast du gebaut und wofür? Ein paar Stichpunkte reichen.'
                )}
              </p>
            </div>
          </div>

          {name}
          {ideas}
        </div>
        <section className="dashboard-studio-panel flex min-w-0 flex-col gap-5 p-4 sm:p-6 xl:sticky xl:top-28 xl:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-xl font-semibold wrap-anywhere">
              <HugeiconsIcon
                icon={PencilEdit01Icon}
                className="size-5 shrink-0 text-primary"
              />
              {title.trim() || t('Dein Entwurf')}
            </h2>
            <span className="font-medium text-primary">
              {language === 'de' ? t('Deutsch') : t('Englisch')}
            </span>
          </div>
          <p className="text-pretty text-muted-foreground">
            {t('Beim Sprachwechsel bleiben beide Fassungen erhalten.')}
          </p>

          {fields}
          <p className="text-sm text-muted-foreground">
            {t(
              'Nur in diesem Tab. Kopiere deine Texte, bevor du die Seite verlässt.'
            )}
          </p>
        </section>
      </div>
    </section>
  );
}
