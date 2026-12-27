'use client';

import type { BubblesSidebarSection } from '@bubbles/ui/lib/bubbles-sidebar';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  Add01Icon,
  HugeiconsIcon,
  Search01Icon,
  User02Icon,
} from '@bubbles/ui/lib/hugeicons';
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '@bubbles/ui/shadcn/combobox';
import { InputGroupAddon } from '@bubbles/ui/shadcn/input-group';

import { useCopy } from '@/i18n/client';

type Action = {
  title: string;
  path: string;
  section: string;
  icon: typeof Add01Icon;
};

/** A suggestion only navigates. Creating or publishing still requires the editor. */
export function DashboardSearch({
  sections,
}: {
  sections: BubblesSidebarSection[];
}) {
  const { t, href } = useCopy();
  const router = useRouter();
  const anchor = useComboboxAnchor();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const term = query.trim();
  const actions: Action[] = [];
  for (const section of sections) {
    for (const item of section.items) {
      if (!item.href || item.id === 'dashboard') continue;
      const path = item.navigateHref ?? item.href;
      actions.push({
        title: item.title,
        icon: item.icon ?? Search01Icon,
        path,
        section: section.title,
      });
      function add(title: string, destination: string) {
        actions.push({
          title,
          path: destination,
          icon: Add01Icon,
          section: section.title,
        });
      }
      switch (item.id) {
        case 'vault-entries':
          add(t('Neuer Eintrag'), path + '/new');
          break;
        case 'website-project-texts':
          add(t('Neues Projekt'), path + '?create=project');
          break;
        case 'website-mascots':
          add(t('Neues Maskottchen'), path + '?create=mascot');
          break;
        case 'website-career':
          add(t('Neue berufliche Station'), path + '?create=organization');
          add(t('Neue persönliche Station'), path + '?create=milestone');
          break;
      }
    }
  }
  actions.push({
    title: t('Autorenprofil'),
    icon: User02Icon,
    path: href('/profile'),
    section: t('Zentrale'),
  });
  if (!term)
    actions.sort(
      (a, b) => Number(b.icon === Add01Icon) - Number(a.icon === Add01Icon)
    );
  const words = term.toLocaleLowerCase().split(/\s+/);
  const results = actions.filter(({ title, section }) => {
    const text = (title + ' ' + section).toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
  if (term && sections.some((section) => section.id === 'coding-vault')) {
    results.push({
      title: t('In Beiträgen nach „{0}“ suchen', term),
      icon: Search01Icon,
      path: href('/vault/entries?' + new URLSearchParams({ query: term })),
      section: 'Coding Vault',
    });
  }
  return (
    <div role="search" ref={anchor} className="mx-auto w-full max-w-xl">
      <Combobox<Action>
        value={null}
        items={results}
        filter={null}
        open={open}
        onOpenChange={setOpen}
        inputValue={query}
        onInputValueChange={setQuery}
        itemToStringLabel={(item) => item.title}
        itemToStringValue={(item) => item.path}
        autoHighlight
        onValueChange={(action) => {
          if (!action) return;
          setOpen(false);
          setQuery('');
          router.push(action.path);
        }}>
        <ComboboxInput
          showTrigger={false}
          type="search"
          maxLength={120}
          onFocus={() => setOpen(true)}
          aria-label={t('Dashboard suchen oder erstellen')}
          placeholder={t('Suchen …')}
          className="min-h-11 border-border/50 bg-background/70 shadow-none [&_input]:text-base">
          <InputGroupAddon className="max-[23rem]:hidden">
            <HugeiconsIcon aria-hidden icon={Search01Icon} strokeWidth={2} />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxContent
          anchor={anchor}
          className="w-[max(19rem,var(--anchor-width))] max-w-[calc(100vw-1rem)] bg-popover">
          <ComboboxList
            aria-label={t('Bereiche und Aktionen')}
            className="max-h-[min(26rem,var(--available-height))]">
            {(action: Action) => (
              <ComboboxItem
                key={action.path}
                value={action}
                className="min-h-11 cursor-pointer gap-3 px-3">
                <HugeiconsIcon
                  aria-hidden
                  icon={action.icon}
                  className="size-4"
                />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {action.title}
                </span>
                <span className="text-xs opacity-75">{action.section}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
