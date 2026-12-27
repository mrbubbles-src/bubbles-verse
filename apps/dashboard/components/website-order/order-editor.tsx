'use client';

import type { OrderChange, WebsiteOrder } from '@/lib/website-order/contract';
import type { ProjectStage } from '@bubbles/website-content/projects';

import { orderResult } from '@/lib/website-order/contract';

import { useEffect, useRef, useState } from 'react';

import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  HugeiconsIcon,
  Menu01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

type Entry = WebsiteOrder['entries'][number] & { label: string };

function versions(items: Entry[]) {
  return items.map(({ id, revision }) => ({ id, revision }));
}

function Group({
  title,
  items,
  change,
  busy,
}: {
  title: string;
  items: Entry[];
  change: (items: Entry[]) => void;
  busy: boolean;
}) {
  const { t } = useCopy();
  const [drag, setDrag] = useState<{
    from: number;
    to: number;
    pointer: number;
  }>();
  const [announcement, announce] = useState('');
  function move(from: number, to: number) {
    if (busy || from === to || to < 0 || to >= items.length) return;
    const moved = items[from]!;
    const next = [...items];
    next.splice(from, 1);
    next.splice(to, 0, moved);
    change(next);
    announce(
      t(
        '{0} ist jetzt auf Platz {1} von {2}.',
        moved.label,
        to + 1,
        items.length
      )
    );
  }
  if (!items.length) return null;
  return (
    <section className="min-w-0 space-y-3">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <ol aria-label={title} className="space-y-2">
        {items.map(({ id, label }, i) => (
          <li
            key={id}
            data-order-id={id}
            className={
              'flex min-h-16 scroll-mb-28 items-center gap-1 rounded-xl border p-1.5 sm:gap-3 sm:p-2 ' +
              (drag?.from === i
                ? 'border-primary bg-primary/10'
                : drag?.to === i
                  ? drag.from < i
                    ? 'border-b-2 border-b-primary'
                    : 'border-t-2 border-t-primary'
                  : 'bg-card/40')
            }>
            <span
              aria-hidden
              className="w-6 shrink-0 text-center text-sm font-medium text-muted-foreground tabular-nums">
              {i + 1}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-10 cursor-grab touch-none active:cursor-grabbing"
              aria-label={t('{0} verschieben', label)}
              aria-keyshortcuts="ArrowUp ArrowDown Home End"
              disabled={busy || items.length === 1}
              onKeyDown={(e) => {
                const target = {
                  ArrowUp: i - 1,
                  ArrowDown: i + 1,
                  Home: 0,
                  End: items.length - 1,
                }[e.key];
                if (typeof target !== 'number') return;
                e.preventDefault();
                move(i, target);
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ from: i, to: i, pointer: e.pointerId });
              }}
              onPointerMove={(e) => {
                if (drag?.pointer !== e.pointerId) return;
                const hit = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest('[data-order-id]')
                  ?.getAttribute('data-order-id');
                const to = items.findIndex((item) => item.id === hit);
                if (to !== drag.to) setDrag({ ...drag, to });
              }}
              onPointerUp={(e) => {
                if (drag?.pointer === e.pointerId) {
                  setDrag(undefined);
                  move(drag.from, drag.to);
                }
              }}
              onLostPointerCapture={() => setDrag(undefined)}
              onPointerCancel={() => setDrag(undefined)}>
              <HugeiconsIcon icon={Menu01Icon} className="size-5" />
            </Button>
            <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere sm:text-base">
              {label}
            </span>
            <Button
              type="button"
              size="icon-lg"
              variant="ghost"
              className="size-10"
              disabled={busy || i === 0}
              aria-label={t('{0} nach oben', label)}
              onClick={() => move(i, i - 1)}>
              <HugeiconsIcon icon={ArrowUp01Icon} className="size-5" />
            </Button>
            <Button
              type="button"
              size="icon-lg"
              variant="ghost"
              className="size-10"
              disabled={busy || i === items.length - 1}
              aria-label={t('{0} nach unten', label)}
              onClick={() => move(i, i + 1)}>
              <HugeiconsIcon icon={ArrowDown01Icon} className="size-5" />
            </Button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function OrderEditor({
  stage,
  section,
  title,
  items,
  featured = [],
  onBack,
  onSaved,
}: {
  stage: ProjectStage;
  section: WebsiteOrder['section'];
  title: string;
  items: Entry[];
  featured?: Entry[];
  onBack: () => void;
  onSaved: (changes: OrderChange[]) => void;
}) {
  const { t } = useCopy();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const [entries, setEntries] = useState(items);
  const [pinned, setPinned] = useState(featured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed =
    entries.some((e, i) => e.id !== items[i]?.id) ||
    pinned.some((e, i) => e.id !== featured[i]?.id);

  async function save() {
    if (busy || !changed) return;
    setBusy(true);
    setError('');
    try {
      const body: WebsiteOrder =
        section === 'projects'
          ? { section, pinned: versions(pinned), entries: versions(entries) }
          : { section, entries: versions(entries) };
      const response = await fetch('/api/website/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.status === 409) {
        setError(t('Die Liste wurde inzwischen geändert. Lade die Seite neu.'));
        return;
      }
      if (!response.ok) throw new Error();
      const { changes, refreshPending } = orderResult.parse(
        await response.json()
      );
      if (refreshPending)
        toast.warning(
          t('Reihenfolge gespeichert. Die Website aktualisiert sich verzögert.')
        );
      else toast.success(t('Reihenfolge veröffentlicht.'));
      onSaved(changes);
    } catch {
      setError(
        t(
          'Die Reihenfolge konnte nicht bestätigt werden. Prüfe die Liste vor einem neuen Versuch.'
        )
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-7 pb-10">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">
          {stage === 'development'
            ? t('Entwicklung · Nur auf deiner lokalen Website')
            : t('Produktion · Öffentliche Website')}
        </p>
        <h1
          ref={heading}
          tabIndex={-1}
          className="scroll-mt-32 font-heading text-2xl font-semibold tracking-tight outline-none sm:text-4xl">
          {t('{0} anordnen', title)}
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          {t(
            'Ziehe am Griff oder nutze die Pfeiltasten. Nur die Reihenfolge der veröffentlichten Einträge ändert sich. Deine Entwürfe bleiben privat.'
          )}
        </p>
        {section === 'mascots' && (
          <p className="text-sm text-muted-foreground">
            {t('Die erste Figur ist beim Öffnen der Website ausgewählt.')}
          </p>
        )}
      </header>
      <Group
        title={t('Angepinnt')}
        items={pinned}
        change={setPinned}
        busy={busy}
      />
      <Group
        title={section === 'projects' ? t('Weitere Projekte') : title}
        items={entries}
        change={setEntries}
        busy={busy}
      />
      <footer className="space-y-3 border-t bg-background py-4 sm:sticky sm:bottom-0">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button
            type="button"
            size="lg"
            variant="ghost"
            disabled={busy}
            onClick={onBack}>
            {t('Abbrechen')}
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-auto min-h-10 whitespace-normal"
            disabled={busy || !changed}
            onClick={save}>
            {busy
              ? t('Wird veröffentlicht …')
              : t('Reihenfolge veröffentlichen')}
          </Button>
        </div>
      </footer>
    </section>
  );
}
