import type { ProjectRecord } from '@/lib/website-projects/contract';
import type {
  MascotOptions,
  ProjectDraft,
} from '@bubbles/website-content/projects';

import { HelpTip } from '@bubbles/ui/components/text-hint';
import { Field, FieldDescription, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import { webDestination } from '@bubbles/website-content/projects';

interface Props {
  draft: ProjectDraft;
  mascots: MascotOptions;
  rows: ProjectRecord[];
  id?: string;
  change: (patch: Partial<ProjectDraft>) => void;
}

export function ProjectDetails({ draft, rows, id, change, mascots }: Props) {
  const { pin, order, mascotId } = draft;
  const selected = mascots.find((m) => m.id === mascotId);
  const slots = [1, 2, 3, 4].map((position) => ({
    position,
    occupied: rows.find(
      (item) => item.id !== id && item.publishedPin === position
    )?.draft.title,
  }));
  const blocked = slots.find((item) => item.position === pin)?.occupied;
  return (
    <section className="flex flex-col gap-5">
      <h2 className="font-heading text-xl font-semibold">Auf der Website</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <div className="flex items-center gap-1">
            <FieldLabel htmlFor="project-pin">Platzierung</FieldLabel>
            <HelpTip label="Platzierung erklären">
              Du kannst bis zu vier Projekte anheften. Ein freier Platz zeigt
              den langen Text. Alle weiteren Projekte verwenden den Kurztext.
            </HelpTip>
          </div>
          <Select
            value={String(pin ?? 0)}
            onValueChange={(value) =>
              change({ pin: Number(value) || undefined })
            }>
            <SelectTrigger id="project-pin" className="w-full">
              <SelectValue>
                {pin ? 'Angepinnt · Platz ' + pin : 'Weitere Projekte'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="start" className="max-w-[min(90vw,24rem)]">
              <SelectGroup>
                <SelectItem value="0">Weitere Projekte</SelectItem>
                {slots.map(({ position, occupied }) => (
                  <SelectItem
                    key={position}
                    value={String(position)}
                    disabled={Boolean(occupied)}>
                    <span className="wrap-anywhere whitespace-normal">
                      Platz {position}
                      {occupied ? ' · ' + occupied : ''}
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            Ein belegter Platz wird erst frei, wenn du das bisherige Projekt
            verschiebst und die Änderung veröffentlichst.
          </FieldDescription>
          {blocked && (
            <FieldDescription>
              Platz {pin} ist inzwischen durch {blocked} belegt.
            </FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="project-order">
            Reihenfolge in der Liste
          </FieldLabel>
          <Input
            id="project-order"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={order || ''}
            aria-invalid={!Number.isInteger(order) || order < 1 || order > 9999}
            onChange={(event) => change({ order: Number(event.target.value) })}
          />
          <FieldDescription>
            Für weitere Projekte, kleinste Zahl zuerst.
          </FieldDescription>
        </Field>
      </div>
      <Field>
        <div className="flex items-center gap-1">
          <FieldLabel htmlFor="project-mascot">Maskottchen</FieldLabel>
          <HelpTip label="Maskottchen verlinken">
            {
              'Wähle eine veröffentlichte Figur und füge {mascot} in den Text ein. Auf der Website wird daraus ein Link zur Figur.'
            }
          </HelpTip>
        </div>
        <Select
          value={mascotId ?? 'none'}
          onValueChange={(value) =>
            change({
              mascotId: mascots.find((item) => item.id === value)?.id,
            })
          }>
          <SelectTrigger id="project-mascot" className="w-full">
            <SelectValue>
              {mascotId ? (selected?.name ?? 'Nicht veröffentlicht') : 'Keins'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start">
            <SelectGroup>
              <SelectItem value="none">Keins</SelectItem>
              {mascots.map(({ id: key, name }) => (
                <SelectItem key={key} value={key}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {selected && (
          <FieldDescription>
            Mit <code>{'{mascot}'}</code> verlinkst du {selected.name} im Text.
          </FieldDescription>
        )}
      </Field>
      {(['live', 'github'] as const).map((key) => {
        const value = draft[key] ?? '';
        const valid =
          !value.trim() || webDestination(value.trim(), key === 'github');
        return (
          <Field key={key} data-invalid={!valid || undefined}>
            <FieldLabel htmlFor={'project-' + key}>
              {key === 'live' ? 'Live-Website' : 'GitHub-Repository'}{' '}
              <span className="font-normal text-muted-foreground">
                optional
              </span>
            </FieldLabel>
            <Input
              type="url"
              id={'project-' + key}
              value={value}
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              maxLength={1500}
              placeholder={
                key === 'live' ? 'https://…' : 'https://github.com/name/projekt'
              }
              aria-invalid={!valid}
              onChange={(e) =>
                change({ [key]: e.target.value.trim() || undefined })
              }
            />
            {!valid && (
              <FieldDescription role="alert" className="text-destructive">
                {key === 'live'
                  ? 'Gib einen vollständigen HTTPS-Link ein.'
                  : 'Verwende einen Repository-Link auf https://github.com/.'}
              </FieldDescription>
            )}
          </Field>
        );
      })}
    </section>
  );
}
