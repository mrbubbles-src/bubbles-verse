'use client';

import { useState } from 'react';

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '@bubbles/ui/shadcn/combobox';

import { useCopy } from '../i18n/client';

type TagPickerProps = {
  id: string;
  tags: string[];
  suggestions: readonly string[];
  onChange: (tags: string[]) => void;
};

function uniqueTags(tags: readonly string[]) {
  const known = new Map<string, string>();
  for (const tag of tags) {
    const value = tag.trim();
    const key = value.toLowerCase();
    if (value && !known.has(key)) known.set(key, value);
  }
  return known;
}

export function TagPicker({ id, tags, suggestions, onChange }: TagPickerProps) {
  const { t } = useCopy();
  const anchor = useComboboxAnchor();
  const [query, setQuery] = useState('');
  const selected = uniqueTags(tags);
  const known = uniqueTags([...tags, ...suggestions]);
  const term = query.trim();
  const custom = Boolean(term) && !known.has(term.toLowerCase());
  const items = Array.from(known.values()).filter(
    (tag) => !selected.has(tag.toLowerCase())
  );
  if (custom) items.unshift(term);

  function choose(values: string[]) {
    onChange(Array.from(uniqueTags(values).values()));
    setQuery('');
  }

  function add(text: string) {
    choose([
      ...tags,
      ...text
        .split(',')
        .map((value) => known.get(value.trim().toLowerCase()) ?? value),
    ]);
  }

  return (
    <Combobox
      multiple
      autoHighlight
      items={items}
      value={Array.from(selected.values())}
      onValueChange={choose}
      inputValue={query}
      onInputValueChange={(value) => {
        if (value.includes(',')) add(value);
        else setQuery(value);
      }}
      onOpenChange={(open, details) => {
        if (
          !open &&
          term &&
          (details.reason === 'focus-out' || details.reason === 'outside-press')
        )
          add(term);
        if (!open && details.reason === 'escape-key') setQuery('');
      }}>
      <ComboboxChips ref={anchor} className="min-h-9 min-w-0">
        {Array.from(selected.values(), (tag) => (
          <ComboboxChip
            key={tag}
            className="max-w-full"
            removeLabel={t('Remove {0}', tag)}>
            <span className="truncate">{tag}</span>
          </ComboboxChip>
        ))}
        <ComboboxChipsInput
          id={id}
          className="min-w-24"
          placeholder={t('Select or add a tag')}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            const duplicate = selected.has(term.toLowerCase());
            const hasSelection = event.currentTarget.hasAttribute(
              'aria-activedescendant'
            );
            if (
              event.key === ',' ||
              (event.key === 'Enter' && (duplicate || !hasSelection))
            ) {
              event.preventDefault();
              event.preventBaseUIHandler();
              if (term) add(term);
            }
          }}
        />
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxList>
          {(tag: string) => (
            <ComboboxItem key={tag} value={tag} className="wrap-anywhere">
              {custom && term === tag ? t('Add “{0}”', tag) : tag}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
