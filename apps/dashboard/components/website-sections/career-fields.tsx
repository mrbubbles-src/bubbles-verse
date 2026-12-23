'use client';

import type { ProjectLocale } from '@bubbles/website-content/projects';
import type {
  CareerDraft,
  PositionDraft,
} from '@bubbles/website-content/sections';

import { useState } from 'react';

import { HelpTip } from '@bubbles/ui/components/text-hint';
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  Delete02Icon,
  HugeiconsIcon,
} from '@bubbles/ui/lib/hugeicons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import { Checkbox } from '@bubbles/ui/shadcn/checkbox';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import { Textarea } from '@bubbles/ui/shadcn/textarea';

import { useCopy } from '@/i18n/client';

type Organization = Extract<CareerDraft, { kind: 'organization' }>;
type Props<T extends CareerDraft = CareerDraft> = {
  draft: T;
  language: ProjectLocale;
  change: (draft: T) => void;
  selected?: string;
  select: (id: string | undefined) => void;
};

export function newPosition(roles: PositionDraft[]): PositionDraft {
  let id = 1;
  while (roles.some((row) => row.id === 'role-' + id)) id++;
  return {
    id: 'role-' + id,
    employmentPeriod: {},
    copy: {
      de: { title: '', description: '' },
      en: { title: '', description: '' },
    },
  };
}

function RoleFields({
  draft,
  language,
  change,
  selected,
  select,
}: Props<Organization>) {
  const { t } = useCopy();

  const [deleting, ask] = useState(false);
  const items = draft.positions;
  const index = Math.max(
    0,
    items.findIndex((p) => p.id === selected)
  );
  const position = items[index];
  if (!position) return null;
  const copy = position.copy[language];
  function update(patch: Partial<PositionDraft>) {
    change({
      ...draft,
      positions: items.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    });
  }
  function move(delta: number) {
    const from = items[index];
    if (!from || !items[index + delta]) return;
    const positions = [...items];
    positions.splice(index, 1);
    positions.splice(index + delta, 0, from);
    change({ ...draft, positions });
    select(from.id);
  }
  function add() {
    const next = newPosition(items);
    change({ ...draft, positions: [...items, next] });
    select(next.id);
  }
  function remove() {
    if (items.length < 2) return;
    const remaining = items.filter((_, i) => i !== index);
    change({ ...draft, positions: remaining });
    select(remaining[Math.max(0, index - 1)]?.id);
    ask(false);
  }
  const title = (role: PositionDraft, n: number) =>
    role.copy[language].title ||
    role.copy.de.title ||
    role.copy.en.title ||
    t('Rolle {0}', n + 1);
  return (
    <FieldGroup>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold">{t('Rollen')}</h2>
        <Button
          type="button"
          variant="outline"
          disabled={items.length >= 12}
          onClick={add}>
          <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
          {t('Rolle hinzufügen')}
        </Button>
      </div>
      {items.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={position.id}
            onValueChange={(id) => {
              if (id) select(id);
            }}>
            <SelectTrigger
              aria-label={t('Rolle bearbeiten')}
              className="min-w-0 flex-1 basis-44 whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none">
              <SelectValue className="min-w-0 wrap-anywhere">
                {index + 1}. {title(position, index)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item, i) => (
                  <SelectItem
                    key={item.id}
                    value={item.id}
                    className="pr-7 *:first:min-w-0 *:first:wrap-anywhere *:first:whitespace-normal">
                    {i + 1}. {title(item, i)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <div className="flex gap-1">
            <Button
              type="button"
              aria-label={t('Rolle nach oben')}
              variant="ghost"
              size="icon"
              disabled={index === 0}
              onClick={() => move(-1)}>
              <HugeiconsIcon icon={ArrowUp01Icon} />
            </Button>
            <Button
              type="button"
              aria-label={t('Rolle nach unten')}
              variant="ghost"
              size="icon"
              disabled={index === items.length - 1}
              onClick={() => move(1)}>
              <HugeiconsIcon icon={ArrowDown01Icon} />
            </Button>
            <Button
              type="button"
              aria-label={t('Rolle entfernen')}
              variant="ghost"
              size="icon"
              onClick={() => ask(true)}>
              <HugeiconsIcon icon={Delete02Icon} />
            </Button>
          </div>
        </div>
      )}
      <Field>
        <FieldLabel htmlFor="role-title">{t('Rollenbezeichnung')}</FieldLabel>
        <Input
          id="role-title"
          value={copy.title}
          lang={language}
          maxLength={120}
          onChange={(e) =>
            update({
              copy: {
                ...position.copy,
                [language]: { ...copy, title: e.target.value },
              },
            })
          }
        />
      </Field>
      <FieldGroup className="grid grid-cols-2 gap-3">
        {(['start', 'end'] as const).map((part) => (
          <Field key={part}>
            <FieldLabel htmlFor={'role-' + part}>
              {part === 'start' ? t('Von') : t('Bis')}
            </FieldLabel>
            <Input
              id={'role-' + part}
              value={position.employmentPeriod[part] ?? ''}
              placeholder={part === 'start' ? t('MM.JJJJ') : t('Heute')}
              maxLength={7}
              onChange={(e) =>
                update({
                  employmentPeriod: {
                    ...position.employmentPeriod,
                    [part]: e.target.value || undefined,
                  },
                })
              }
            />
          </Field>
        ))}
        <FieldDescription className="col-span-2">
          {t(
            'Jahr oder Monat und Jahr, z. B. 2022 oder 09.2022. Bei laufenden Rollen bleibt „Bis“ leer.'
          )}
        </FieldDescription>
      </FieldGroup>
      <Field>
        <FieldLabel htmlFor="role-description">{t('Beschreibung')}</FieldLabel>
        <Textarea
          id="role-description"
          lang={language}
          className="min-h-28"
          value={copy.description}
          maxLength={1600}
          onChange={(e) =>
            update({
              copy: {
                ...position.copy,
                [language]: { ...copy, description: e.target.value },
              },
            })
          }
        />
      </Field>
      <Field orientation="horizontal">
        <Checkbox
          id="role-expanded"
          checked={position.isExpanded ?? false}
          onCheckedChange={(v) => update({ isExpanded: v })}
        />
        <FieldLabel htmlFor="role-expanded">
          {t('Beschreibung beim Öffnen der Station anzeigen')}
        </FieldLabel>
      </Field>
      <AlertDialog open={deleting} onOpenChange={ask}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Rolle entfernen?')}</AlertDialogTitle>
            <AlertDialogDescription>
              „{title(position, index)}
              {t(
                '“ wird in beiden Sprachen aus deinem Entwurf entfernt. Die Website ändert sich erst beim Veröffentlichen.'
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Abbrechen')}</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>
              {t('Rolle entfernen')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FieldGroup>
  );
}

export function CareerFields({
  draft,
  language,
  change,
  selected,
  select,
}: Props) {
  const { t } = useCopy();

  const period = (
    <Field>
      <FieldLabel htmlFor="career-period">
        {t('Zeitraum auf der Website')}
      </FieldLabel>
      <Input
        id="career-period"
        maxLength={48}
        lang={language}
        value={draft.copy[language].periodLabel}
        placeholder={language === 'de' ? '2022 – Heute' : '2022 – Today'}
        onChange={(e) => {
          const next = { ...draft };
          next.copy = {
            ...draft.copy,
            [language]: {
              ...draft.copy[language],
              periodLabel: e.target.value,
            },
          };
          change(next);
        }}
      />
    </Field>
  );
  if (draft.kind === 'milestone') {
    const text = draft.copy[language];
    return (
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="milestone-name">{t('Titel')}</FieldLabel>
          <Input
            id="milestone-name"
            maxLength={120}
            lang={language}
            value={text.title}
            onChange={(e) =>
              change({
                ...draft,
                copy: {
                  ...draft.copy,
                  [language]: { ...text, title: e.target.value },
                },
              })
            }
          />
        </Field>
        {period}
        <Field>
          <FieldLabel htmlFor="milestone-text">{t('Beschreibung')}</FieldLabel>
          <Textarea
            className="min-h-36"
            id="milestone-text"
            maxLength={1600}
            lang={language}
            value={text.description}
            onChange={(e) =>
              change({
                ...draft,
                copy: {
                  ...draft.copy,
                  [language]: { ...text, description: e.target.value },
                },
              })
            }
          />
        </Field>
      </FieldGroup>
    );
  }
  const text = draft.copy[language];
  const markers = {
    work: t('Beruf'),
    startup: t('Gründung'),
    education: t('Bildung'),
  };
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="company-name">
          {t('Unternehmen oder Einrichtung')}
        </FieldLabel>
        <Input
          id="company-name"
          value={draft.companyName}
          maxLength={120}
          onChange={(e) => change({ ...draft, companyName: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="company-summary">
          {t('Kurzbeschreibung')}
        </FieldLabel>
        <Input
          id="company-summary"
          value={text.summary}
          maxLength={120}
          lang={language}
          onChange={(e) =>
            change({
              ...draft,
              copy: {
                ...draft.copy,
                [language]: { ...text, summary: e.target.value },
              },
            })
          }
        />
      </Field>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {period}
        <Field>
          <FieldLabel htmlFor="career-marker">{t('Symbol')}</FieldLabel>
          <Select
            value={draft.marker ?? 'work'}
            onValueChange={(v) =>
              change({
                ...draft,
                marker: v === 'education' || v === 'startup' ? v : undefined,
              })
            }>
            <SelectTrigger id="career-marker" className="w-full">
              <SelectValue>{markers[draft.marker ?? 'work']}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {Object.entries(markers).map(([v, label]) => (
                  <SelectItem key={v} value={v}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      <Field>
        <FieldLabel htmlFor="company-website">
          {t('Website der Organisation (optional)')}
        </FieldLabel>
        <Input
          id="company-website"
          type="url"
          maxLength={1500}
          placeholder="https://"
          value={draft.companyWebsite ?? ''}
          onChange={(e) =>
            change({ ...draft, companyWebsite: e.target.value || undefined })
          }
        />
      </Field>
      <Field orientation="horizontal">
        <Checkbox
          id="current-employer"
          aria-describedby="current-description"
          checked={draft.isCurrentEmployer ?? false}
          onCheckedChange={(checked) =>
            change({ ...draft, isCurrentEmployer: checked })
          }
        />
        <FieldLabel htmlFor="current-employer">
          {t('Aktuelle Station hervorheben')}
        </FieldLabel>
        <HelpTip label={t('Hervorhebung erklären')}>
          {t(
            'Das Symbol erhält die Akzentfarbe. Du kannst mehrere aktuelle Stationen markieren, etwa Arbeit und Weiterbildung.'
          )}
        </HelpTip>
      </Field>
      <FieldDescription id="current-description" className="-mt-4">
        {t(
          'Färbt das Symbol dieser Station auf der Website. Reihenfolge und Aufklappen bleiben gleich.'
        )}
      </FieldDescription>
      <RoleFields
        selected={selected}
        select={select}
        draft={draft}
        change={change}
        language={language}
      />
    </FieldGroup>
  );
}
