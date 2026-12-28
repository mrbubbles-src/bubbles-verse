'use client';

import type { OrderChange, WebsiteOrder } from '@/lib/website-order/contract';
import type { ProjectStage } from '@bubbles/website-content/projects';

import { orderResult } from '@/lib/website-order/contract';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';

import { OrderLists } from '@/components/order/order-lists';
import { useCopy } from '@/i18n/client';

type Entry = WebsiteOrder['entries'][number] & { label: string };

function versions(items: Entry[]) {
  return items.map(({ id, revision }) => ({ id, revision }));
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
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const [groups, setGroups] = useState({ entries: items, pinned: featured });
  const { pinned, entries } = groups;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed =
    entries.length !== items.length ||
    pinned.length !== featured.length ||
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
      router.refresh();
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
    <section className="dashboard-collection max-w-4xl">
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
          {section === 'projects'
            ? t(
                'Ziehe ein Projekt auf eines in der anderen Gruppe, um die Plätze zu tauschen. Du kannst auch einen freien Platz oder das Pfeilmenü nutzen. Deine Entwürfe bleiben privat.'
              )
            : t(
                'Ziehe am Griff oder nutze die Pfeiltasten. Nur die Reihenfolge der veröffentlichten Einträge ändert sich. Deine Entwürfe bleiben privat.'
              )}
        </p>
        {section === 'mascots' && (
          <p className="text-sm text-muted-foreground">
            {t('Die erste Figur ist beim Öffnen der Website ausgewählt.')}
          </p>
        )}
      </header>
      <OrderLists
        title={title}
        groups={groups}
        change={setGroups}
        busy={busy}
        projects={section === 'projects'}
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
