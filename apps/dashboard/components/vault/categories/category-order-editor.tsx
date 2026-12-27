'use client';

import type { CategoryOrder } from '@/lib/vault/category-order';
import type { VaultCategoryTreeNode } from '@/lib/vault/category-tree';

import { useEffect, useRef, useState, useTransition } from 'react';

import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldLabel } from '@bubbles/ui/shadcn/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { saveCategoryOrderAction } from '@/app/[lang]/(dashboard)/vault/categories/actions';
import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { OrderLists } from '@/components/order/order-lists';
import { useCopy } from '@/i18n/client';

function entries(nodes: VaultCategoryTreeNode[]) {
  return nodes.map(
    ({ id, name, sortOrder, updatedAt, parentId, entryCount }) => ({
      parentId,
      entryCount,
      id,
      label: name,
      sortOrder,
      updatedAt,
    })
  );
}

export function CategoryOrderEditor({
  categories,
  notice,
  onClose,
}: {
  categories: VaultCategoryTreeNode[];
  notice: string;
  onClose: () => void;
}) {
  const { t } = useCopy();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  // The baseline stays fixed even if the server refreshes while an order is being edited.
  const [initial] = useState(() => {
    const canMove =
      categories.length > 1 &&
      categories.some((parent) => parent.children.length > 0);
    return [
      { parentId: null, name: null, items: entries(categories) },
      ...categories.map((parent) => ({
        parentId: parent.id,
        name: parent.name,
        items: entries(parent.children),
      })),
    ].filter((list) => list.items.length > 1 || (list.parentId && canMove));
  });
  const [orders, setOrders] = useState(() => initial.map((list) => list.items));
  const [selected, setSelected] = useState(0);
  const [target, setTarget] = useState<number>();
  const paired = initial[selected]?.parentId !== null && initial.length > 2;
  const second = paired
    ? target !== undefined && target !== selected
      ? target
      : selected === 1
        ? 2
        : 1
    : undefined;
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState('');
  const changes: CategoryOrder = [];
  const moves: {
    id: string;
    label: string;
    from: string;
    to: string;
    count: number;
  }[] = [];
  const choices = initial.map(({ items, parentId, name }, index) => {
    const current = orders[index]!;
    const changed =
      current.length !== items.length ||
      current.some((item, i) => item.id !== items[i]?.id);
    if (changed)
      changes.push({
        parentId,
        entries: current.map(
          ({
            id,
            sortOrder,
            updatedAt,
            parentId: original,
            label,
            entryCount,
          }) => {
            const row = { id, sortOrder, updatedAt };
            if (!original || original === parentId || !name) return row;
            moves.push({
              id,
              label,
              from: initial.find((group) => group.parentId === original)!.name!,
              to: name,
              count: entryCount,
            });
            return { ...row, sourceParentId: original };
          }
        ),
      });
    return {
      title:
        name === null
          ? t('Oberkategorien')
          : t('Unterkategorien von {0}', name),
      changed,
    };
  });
  function updateOrders(next: typeof orders) {
    setError('');
    setOrders(next);
  }
  function save() {
    if (!changes.length || busy) return;
    setError('');
    startTransition(async () => {
      try {
        const status = await saveCategoryOrderAction(changes);
        if (status === 'saved') {
          toast.success(t('Reihenfolge gespeichert.'));
          onClose();
          return;
        }
        if (status === 'path-conflict') {
          setError(
            t(
              'Ein Beitragspfad wäre ungültig, zu lang oder doppelt. Es wurde nichts geändert.'
            )
          );
          return;
        }
        if (status === 'stale') {
          setError(
            t('Die Liste wurde inzwischen geändert. Lade die Seite neu.')
          );
          return;
        }
        setError(
          t('Bitte prüfe die Kategorie-Daten und versuche es noch einmal.')
        );
      } catch {
        setError(
          t(
            'Die Reihenfolge konnte nicht bestätigt werden. Prüfe die Liste vor einem neuen Versuch.'
          )
        );
      }
    });
  }
  return (
    <section className="dashboard-collection">
      <DashboardToolbar
        notice={notice}
        headingRef={heading}
        title={t('Kategorien anordnen')}
        actions={
          <>
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={onClose}>
              {t('Abbrechen')}
            </Button>
            <Button
              type="button"
              disabled={busy || !changes.length}
              onClick={save}>
              {busy ? t('Speichere …') : t('Reihenfolge speichern')}
            </Button>
          </>
        }>
        {paired
          ? t(
              'Ziehe zwischen den Gruppen oder nutze den Doppelpfeil in der Zeile.'
            )
          : t('Ziehe am Griff oder nutze die Pfeiltasten.')}
      </DashboardToolbar>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {moves.length > 0 && (
        <div className="space-y-1 bg-card/60 px-3 py-2 text-sm" role="status">
          <h2 className="sr-only">{t('Verschobene Unterkategorien')}</h2>
          <ul>
            {moves.map(({ id, label, from, to, count }) => (
              <li key={id} className="wrap-anywhere">
                <strong>{label}</strong> · {from} → {to} ·{' '}
                {count === 1 ? t('1 Beitrag') : t('{0} Beiträge', count)}
              </li>
            ))}
          </ul>
          {moves.some((move) => move.count > 0) && (
            <p className="text-muted-foreground">
              {t(
                'Die Links der zugehörigen Beiträge ändern sich mit. Bisherige Links führen danach nicht mehr zum Beitrag.'
              )}
            </p>
          )}
        </div>
      )}
      {choices.length > 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="vault-order-list">{t('Liste')}</FieldLabel>
            <Select
              value={String(selected)}
              disabled={busy}
              onValueChange={(value) => {
                if (value === null) return;
                const index = Number(value);
                if (index === second) setTarget(selected);
                setSelected(index);
              }}>
              <SelectTrigger id="vault-order-list" className="w-full">
                <SelectValue className="min-w-0 truncate">
                  {choices[selected]?.title}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {choices.map(({ title, changed }, index) => (
                    <SelectItem
                      key={initial[index]?.parentId ?? '_top'}
                      value={String(index)}>
                      {title}
                      {changed ? ' · ' + t('Geändert') : ''}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          {second !== undefined && (
            <Field>
              <FieldLabel htmlFor="vault-order-target">
                {t('Zweite Oberkategorie')}
              </FieldLabel>
              <Select
                value={String(second)}
                disabled={busy}
                onValueChange={(value) => {
                  if (value !== null) setTarget(Number(value));
                }}>
                <SelectTrigger id="vault-order-target" className="w-full">
                  <SelectValue className="min-w-0 truncate">
                    {initial[second]?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    {initial.map(
                      ({ parentId, name }, index) =>
                        parentId &&
                        selected !== index && (
                          <SelectItem key={parentId} value={String(index)}>
                            {name}
                          </SelectItem>
                        )
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </div>
      )}
      {orders[selected] && choices[selected] && (
        <OrderLists
          key={selected + '/' + second}
          title={initial[selected]?.name ?? choices[selected].title}
          secondTitle={
            second !== undefined
              ? (initial[second]?.name ?? undefined)
              : undefined
          }
          showTitle={choices.length === 1 || paired}
          projects={false}
          busy={busy}
          groups={{
            entries: orders[selected],
            pinned: second === undefined ? [] : (orders[second] ?? []),
          }}
          change={({ entries, pinned }) =>
            updateOrders(
              orders.map((order, index) =>
                index === selected ? entries : index === second ? pinned : order
              )
            )
          }
        />
      )}
    </section>
  );
}
