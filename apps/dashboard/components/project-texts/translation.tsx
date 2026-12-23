'use client';

import type { ProjectLanguage } from '@/lib/project-texts/contract';
import type {
  TranslatedCopy,
  TranslationField,
  TranslationTopic,
} from '@/lib/project-texts/translation';
import type { ProjectDraft } from '@bubbles/website-content/projects';
import type { SectionDraft } from '@bubbles/website-content/sections';

import {
  translationInput,
  translationLabels,
} from '@/lib/project-texts/translation';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { Checkbox } from '@bubbles/ui/shadcn/checkbox';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import { mascotMention } from '@bubbles/website-content/project-copy';

import { useCopy } from '@/i18n/client';

export type TranslationGroup = {
  id: string;
  label: string;
  topic: TranslationTopic;
  copy: Record<ProjectLanguage, TranslatedCopy>;
  mentionLength?: number;
  activeRole?: boolean;
  onSelect?: () => void;
  apply: (lang: ProjectLanguage, translated: TranslatedCopy) => void;
};

const characters = new Intl.Segmenter('de', { granularity: 'grapheme' });

export function projectGroup(
  draft: ProjectDraft,
  mascot: string | undefined,
  change: (draft: ProjectDraft) => void
): TranslationGroup {
  const count = (text: string) => Array.from(characters.segment(text)).length;
  return {
    id: 'project',
    topic: 'project',
    label: 'Projekttexte',
    copy: {
      de: { ...draft.copy.de, alt: draft.alt.de },
      en: { ...draft.copy.en, alt: draft.alt.en },
    },
    mentionLength: mascot
      ? Math.max(count(mascot), count(draft.title.trim()))
      : undefined,
    apply(lang, { alt, ...values }) {
      change({
        ...draft,
        alt: alt === undefined ? draft.alt : { ...draft.alt, [lang]: alt },
        copy: { ...draft.copy, [lang]: { ...draft.copy[lang], ...values } },
      });
    },
  };
}

export function sectionGroups(
  draft: SectionDraft,
  change: (draft: SectionDraft) => void,
  activeRole: string | undefined,
  selectRole: (role: string) => void
): TranslationGroup[] {
  const groups: TranslationGroup[] = [
    {
      id: 'main',
      label: 'Station',
      topic: draft.kind,
      copy: draft.copy,
      apply(lang, values) {
        change({
          ...draft,
          copy: { ...draft.copy, [lang]: { ...draft.copy[lang], ...values } },
        } as SectionDraft);
      },
    },
  ];
  if (draft.kind === 'organization') {
    for (const [index, role] of draft.positions.entries()) {
      groups.push({
        id: 'role-' + role.id,
        activeRole: role.id === activeRole,
        onSelect: () => selectRole(role.id),
        label:
          'Rolle ' +
          (index + 1) +
          (role.copy.de.title || role.copy.en.title
            ? ' · ' + (role.copy.de.title || role.copy.en.title)
            : ''),
        topic: 'role',
        copy: role.copy,
        apply(lang, values) {
          change({
            ...draft,
            positions: draft.positions.map((position) =>
              position.id === role.id
                ? {
                    ...position,
                    copy: {
                      ...position.copy,
                      [lang]: { ...position.copy[lang], ...values },
                    },
                  }
                : position
            ),
          });
        },
      });
    }
  }
  return groups;
}

export function useTranslation(
  groups: TranslationGroup[],
  from: ProjectLanguage
) {
  const { t } = useCopy();

  const [selected, select] = useState('');
  const [omitted, omit] = useState(() => new Set<TranslationField>());
  const group =
    (selected.startsWith('role-') && groups.find((g) => g.activeRole)) ||
    groups.find((g) => g.id === selected) ||
    groups[0]!;
  const to = from === 'de' ? 'en' : 'de';
  const original = group.copy[from];
  const fields = (Object.keys(original) as TranslationField[]).filter((k) =>
    original[k]?.trim()
  );
  const chosen = fields.filter((k) => !omitted.has(k));
  const hasMarker = chosen.some((k) => original[k]?.includes(mascotMention));
  const parsed = translationInput.safeParse({
    from,
    topic: group.topic,
    fields: Object.fromEntries(chosen.map((k) => [k, original[k]])),
    ...(hasMarker && { mentionLength: group.mentionLength }),
  });
  const issue = !fields.length
    ? t('Schreib zuerst einen Text in der ausgewählten Sprache.')
    : !chosen.length
      ? t('Wähle mindestens ein Feld.')
      : hasMarker && !group.mentionLength
        ? t('Wähle für den Platzhalter ein Maskottchen aus.')
        : !parsed.success
          ? t('Prüfe Länge und Platzhalter deiner Texte.')
          : null;
  const name =
    from === 'de'
      ? t('Ins Englische übersetzen')
      : t('Ins Deutsche übersetzen');
  return {
    groups,
    group,
    fields,
    chosen,
    omitted,
    to: to as ProjectLanguage,
    name,
    issue,
    input: parsed.data,
    select: (id: string) => {
      groups.find((g) => g.id === id)?.onSelect?.();
      select(id);
      omit(new Set());
    },
    toggle: (field: TranslationField, checked: boolean) =>
      omit((prev) => {
        const next = new Set(prev);
        if (checked) next.delete(field);
        else next.add(field);
        return next;
      }),
  };
}

type Selection = ReturnType<typeof useTranslation>;

export function TranslationPicker({
  selection: s,
  busy,
}: {
  selection: Selection;
  busy: boolean;
}) {
  const { t, label } = useCopy();
  const groupName = (group: TranslationGroup) =>
    group.topic === 'role'
      ? group.label.replace(/^Rolle /, t('Rolle') + ' ')
      : label(group.label);
  return (
    <div className="space-y-3">
      {s.groups.length > 1 && (
        <Select
          value={s.group.id}
          disabled={busy}
          onValueChange={(id) => id && s.select(id)}>
          <SelectTrigger
            aria-label={t('Bereich übersetzen')}
            className="w-full min-w-0 whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none">
            <SelectValue className="min-w-0 wrap-anywhere">
              {groupName(s.group)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {s.groups.map((group) => (
                <SelectItem
                  key={group.id}
                  value={group.id}
                  className="pr-7 *:first:min-w-0 *:first:wrap-anywhere *:first:whitespace-normal">
                  {groupName(group)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      {!!s.fields.length && (
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
          <legend className="mb-1 text-sm font-medium">
            {t('Diese Felder übersetzen')}
          </legend>
          {s.fields.map((k) => (
            <label key={k} className="flex items-center gap-2 py-1 text-sm">
              <Checkbox
                disabled={busy}
                checked={!s.omitted.has(k)}
                onCheckedChange={(v) => s.toggle(k, v)}
              />
              {label(translationLabels[k])}
            </label>
          ))}
        </fieldset>
      )}
      {s.issue && <p className="text-sm text-muted-foreground">{s.issue}</p>}
    </div>
  );
}

export function TranslationPreview({
  selection: s,
  values,
  apply,
  busy,
}: {
  selection: Selection;
  values: TranslatedCopy;
  apply: () => void;
  busy: boolean;
}) {
  const { t, label } = useCopy();
  const current = s.group.copy[s.to];
  const replacing = s.chosen.some(
    (k) => current[k]?.trim() && current[k] !== values[k]
  );
  return (
    <section
      className="space-y-4 rounded-lg border p-4"
      aria-label={t('Übersetzung prüfen')}>
      <h4 className="font-semibold">
        {s.to === 'de' ? t('Deutsche') : t('Englische')} {t('Vorschau')}
      </h4>
      {s.chosen.map((k) => (
        <div key={k} className="space-y-1">
          <p className="text-sm font-medium text-primary">
            {label(translationLabels[k])}
          </p>
          {current[k] && current[k] !== values[k] && (
            <p className="text-sm text-muted-foreground">
              {t('Bisher ·')}{' '}
              <span lang={s.to} className="wrap-anywhere whitespace-pre-line">
                {current[k]}
              </span>
            </p>
          )}
          <p lang={s.to} className="wrap-anywhere whitespace-pre-line">
            {values[k]}
          </p>
        </div>
      ))}
      <p className="text-sm text-muted-foreground">
        {t('Nur die ausgewählten Felder auf')}{' '}
        {s.to === 'de' ? t('Deutsch') : t('Englisch')}{' '}
        {t('ändern sich. Du kannst sie vor dem Speichern bearbeiten.')}
      </p>
      <Button
        className="max-w-full whitespace-normal"
        disabled={busy}
        type="button"
        onClick={apply}>
        {replacing ? t('Zieltexte ersetzen') : t('Übersetzung übernehmen')}
      </Button>
    </section>
  );
}
