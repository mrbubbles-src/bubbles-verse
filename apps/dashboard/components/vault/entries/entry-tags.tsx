'use client';

import type { VaultEntryListFilters } from '@/lib/vault/entries';

import { useState } from 'react';

import { Badge } from '@bubbles/ui/shadcn/badge';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@bubbles/ui/shadcn/popover';

import { useCopy } from '@/i18n/client';
import { EntryFilterLink } from './vault-entry-filters';

const visibleTags = 2;

export function EntryTags({
  tags,
  selection,
  apply,
}: {
  tags: string[];
  selection: VaultEntryListFilters;
  apply: (changes: Partial<VaultEntryListFilters>) => void;
}) {
  const { t } = useCopy();
  const [open, setOpen] = useState(false);
  if (!tags.length)
    return (
      <span
        className="text-sm text-muted-foreground"
        aria-label={t('Keine Tags')}>
        —
      </span>
    );

  const selected = selection.tags ?? [];
  function tagLink(tag: string, compact = true) {
    const current = selected.find(
      (item) => item.toLowerCase() === tag.toLowerCase()
    );
    const changes = {
      tags: current
        ? selected.filter((item) => item !== current)
        : [...selected, tag],
    };
    return (
      <Badge
        key={tag}
        variant={current ? 'default' : 'secondary'}
        className={
          compact
            ? 'min-w-0 shrink px-2'
            : 'h-auto max-w-full px-2 wrap-anywhere whitespace-normal'
        }
        render={
          <EntryFilterLink
            selection={selection}
            changes={changes}
            apply={(update) => {
              setOpen(false);
              apply(update);
            }}
            aria-current={current ? 'true' : undefined}
            aria-label={
              current
                ? t('Filter {0} entfernen', tag)
                : t('Nach Tag {0} filtern', tag)
            }
          />
        }>
        <span className={compact ? 'truncate' : undefined}>{tag}</span>
      </Badge>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      {tags.slice(0, visibleTags).map((tag) => tagLink(tag))}
      {tags.length > visibleTags && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            className="h-7 shrink-0 rounded-xs px-1.5 text-xs font-semibold text-primary tabular-nums hover:bg-primary/10 focus-visible:ring-2"
            aria-label={t(
              '{0} weitere Tags anzeigen',
              tags.length - visibleTags
            )}>
            +{tags.length - visibleTags}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="max-h-60 max-w-[calc(100vw-2rem)] overflow-y-auto p-3">
            <PopoverTitle className="sr-only">{t('Weitere Tags')}</PopoverTitle>
            <div className="flex flex-wrap gap-2">
              {tags.slice(visibleTags).map((tag) => tagLink(tag, false))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
