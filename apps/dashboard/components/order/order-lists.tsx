import { useId, useState } from 'react';

import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  HugeiconsIcon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';
import { ArrowDownUp, GripVertical } from 'lucide-react';

import type { Group, Position } from './use-order-drag';
import { useCopy } from '@/i18n/client';
import { useOrderDrag } from './use-order-drag';

type Groups<Item> = Record<Group, Item[]>;

export function OrderLists<Item extends { id: string; label: string }>({
  groups,
  projects,
  showTitle = projects,
  title,
  secondTitle,
  busy,
  change,
}: {
  groups: Groups<Item>;
  projects: boolean;
  showTitle?: boolean;
  title: string;
  secondTitle?: string;
  busy: boolean;
  change: (groups: Groups<Item>) => void;
}) {
  const { t } = useCopy();
  const [announcement, announce] = useState('');
  const gripId = useId();
  const { board, drag, start, preview, events } = useOrderDrag(move, projects);
  const paired = secondTitle !== undefined;
  const headings = {
    pinned: secondTitle ?? t('Angepinnt'),
    entries: projects ? t('Weitere Projekte') : title,
  };
  function canAppend(group: Group) {
    return (
      groups[group].length < (paired ? 999 : group === 'pinned' ? 4 : 9999)
    );
  }
  function move(from: Position, to: Position) {
    if (busy) return;
    const source = groups[from.group];
    const dest = groups[to.group];
    const moved = source[from.index];
    if (!moved || to.index < 0 || to.index > dest.length) return;
    const next = { pinned: [...groups.pinned], entries: [...groups.entries] };
    if (from.group === to.group) {
      if (from.index === to.index || to.index >= dest.length) return;
      next[from.group].splice(from.index, 1);
      next[to.group].splice(to.index, 0, moved);
      announce(
        t(
          '{0} ist jetzt auf Platz {1} von {2}.',
          moved.label,
          to.index + 1,
          dest.length
        )
      );
    } else {
      const swapped = projects ? dest[to.index] : undefined;
      if ((!projects && !paired) || (!swapped && !canAppend(to.group))) return;
      if (swapped) {
        next[from.group][from.index] = swapped;
        next[to.group][to.index] = moved;
      } else {
        next[from.group].splice(from.index, 1);
        next[to.group].splice(to.index, 0, moved);
      }
      announce(
        swapped
          ? t(
              '{0} und {1} haben die Plätze getauscht.',
              moved.label,
              swapped.label
            )
          : t(
              '{0} ist jetzt in der Gruppe „{1}“.',
              moved.label,
              headings[to.group]
            )
      );
      requestAnimationFrame(() => {
        document.getElementById(gripId + moved.id)?.focus();
      });
    }
    change(next);
  }
  function renderGroup(group: Group) {
    const items = groups[group];
    const other = group === 'pinned' ? 'entries' : 'pinned';
    const movable = projects || paired || items.length > 1;
    const target = drag?.to?.group === group ? drag.to : undefined;
    return (
      <section className="min-w-0 space-y-3" data-order-group={group}>
        <h2
          className={
            showTitle ? 'font-heading text-xl font-semibold' : 'sr-only'
          }>
          {headings[group]}
          {projects && group === 'pinned' && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {t('{0} von 4', items.length)}
            </span>
          )}
        </h2>
        <div className="relative">
          <ol aria-label={headings[group]} className="flex flex-col gap-2">
            {items.map(({ id, label }, i) => {
              const { grabbed, offset, rank } = preview(group, i);
              const place = { group, index: i };
              return (
                <li
                  key={id}
                  data-order-id={id}
                  onPointerDown={(event) => {
                    if (!busy && movable) start(event, group, i);
                  }}
                  style={
                    drag && !grabbed
                      ? { transform: `translateY(${offset}px)` }
                      : undefined
                  }
                  className={
                    'flex min-h-16 scroll-mb-28 items-center gap-1 rounded-xs px-2 py-1.5 select-none sm:gap-3 sm:px-3 sm:py-2 ' +
                    (grabbed
                      ? 'relative z-20 cursor-grabbing bg-card text-primary shadow-xl ring-2 ring-primary ' +
                        (!drag?.to ? 'opacity-65' : 'motion-safe:scale-[1.012]')
                      : 'bg-card/65 ' +
                        (drag
                          ? 'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out'
                          : movable && !busy
                            ? 'cursor-grab hover:bg-card'
                            : ''))
                  }>
                  <span
                    aria-hidden
                    className="w-6 shrink-0 text-center text-sm font-medium text-muted-foreground tabular-nums">
                    {rank}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    data-grip=""
                    id={gripId + id}
                    className="size-10 cursor-grab touch-none text-primary active:cursor-grabbing"
                    aria-label={t('{0} verschieben', label)}
                    aria-keyshortcuts="ArrowUp ArrowDown Home End"
                    disabled={busy || !movable}
                    onKeyDown={(e) => {
                      if (drag) return;
                      const target = {
                        ArrowUp: i - 1,
                        ArrowDown: i + 1,
                        Home: 0,
                        End: items.length - 1,
                      }[e.key];
                      if (typeof target !== 'number') return;
                      e.preventDefault();
                      move(place, { group, index: target });
                    }}>
                    <GripVertical aria-hidden className="size-6" />
                  </Button>
                  <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere sm:text-base">
                    {label}
                    {grabbed &&
                      drag?.to &&
                      drag.to.group !== group &&
                      !drag.to.append && (
                        <span
                          aria-hidden
                          className="absolute -top-5 left-2 max-w-[94%] truncate rounded-xs bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                          {t(
                            paired ? 'Vor {0} einfügen' : 'Tausch mit {0}',
                            groups[other][drag.to.index]!.label
                          )}
                        </span>
                      )}
                  </span>
                  <Button
                    type="button"
                    size="icon-lg"
                    variant="ghost"
                    className="size-10"
                    disabled={!!drag || busy || i === 0}
                    aria-label={t('{0} nach oben', label)}
                    onClick={() => move(place, { group, index: i - 1 })}>
                    <HugeiconsIcon icon={ArrowUp01Icon} className="size-5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-lg"
                    variant="ghost"
                    className="size-10"
                    disabled={!!drag || busy || i === items.length - 1}
                    aria-label={t('{0} nach unten', label)}
                    onClick={() => move(place, { group, index: i + 1 })}>
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-5" />
                  </Button>
                  {paired && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            size="icon-lg"
                            variant="ghost"
                            disabled={!!drag || busy || !canAppend(other)}
                            aria-label={t(
                              '{0} nach {1} verschieben',
                              label,
                              headings[other]
                            )}
                            onClick={() =>
                              move(place, {
                                group: other,
                                index: groups[other].length,
                              })
                            }
                          />
                        }>
                        <ArrowDownUp aria-hidden className="size-5" />
                      </TooltipTrigger>
                      <TooltipContent>
                        {t('{0} nach {1} verschieben', label, headings[other])}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {projects && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            className="size-10"
                            disabled={!!drag || busy}
                            aria-label={t('Gruppe wechseln für {0}', label)}
                          />
                        }>
                        <ArrowDownUp className="size-5" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {canAppend(other) && (
                          <DropdownMenuItem
                            onClick={() =>
                              move(place, {
                                group: other,
                                index: groups[other].length,
                              })
                            }>
                            {other === 'pinned'
                              ? t('Anpinnen')
                              : t('Zu weiteren Projekten')}
                          </DropdownMenuItem>
                        )}
                        {groups[other].length > 0 && (
                          <DropdownMenuGroup>
                            <DropdownMenuLabel>
                              {t('Platz tauschen mit')}
                            </DropdownMenuLabel>
                            {groups[other].map((item, index) => (
                              <DropdownMenuItem
                                key={item.id}
                                onClick={() =>
                                  move(place, { group: other, index })
                                }>
                                {item.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuGroup>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              );
            })}
          </ol>
          {(projects || paired) &&
            canAppend(group) &&
            groups[other].length > 0 && (
              <div
                data-append=""
                aria-hidden
                className={
                  'flex min-h-14 items-center justify-center rounded-xs border border-dashed px-3 text-center text-sm ' +
                  (items.length ? 'mt-2 ' : '') +
                  (target?.append
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'text-muted-foreground')
                }>
                {paired
                  ? t('Hier in „{0}“ ablegen', headings[group])
                  : group === 'pinned'
                    ? t('Hier ablegen zum Anpinnen')
                    : t('Hier ablegen, um den Pin zu lösen')}
              </div>
            )}
        </div>
      </section>
    );
  }
  return (
    <div ref={board} {...events} className="relative space-y-7">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {drag?.to && !drag.to.append && (
        <div
          aria-hidden
          className={
            paired && drag.to.group !== drag.from.group
              ? 'pointer-events-none absolute inset-x-0 bg-primary'
              : 'pointer-events-none absolute inset-x-0 rounded-xs border border-dashed border-primary/60 bg-primary/10'
          }
          style={{
            top: drag.to.top,
            height:
              paired && drag.to.group !== drag.from.group
                ? 3
                : drag.to.bottom - drag.to.top,
          }}
        />
      )}
      {projects && renderGroup('pinned')}
      {renderGroup('entries')}
      {paired && renderGroup('pinned')}
    </div>
  );
}
