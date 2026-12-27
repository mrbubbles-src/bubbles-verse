'use client';

import type { VaultEntryCategoryOption } from '@/lib/vault/category-tree';

import { useId, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { FormDialog } from '@bubbles/ui/components/form-dialog';
import { Add01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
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

import { useCopy } from '@/i18n/client';

type CategorySelection = {
  categories: VaultEntryCategoryOption[];
  categoryId: string | null;
  onChange: (id: string | null) => void;
  filter?: boolean;
};

/** A single URL parameter can represent a group or one exact child. */
export function EntryCategoryFields({
  categories,
  categoryId,
  onChange,
  filter = false,
}: CategorySelection) {
  const { t } = useCopy();
  const id = useId();
  const current = categories.find((item) => item.id === categoryId);
  const parents = categories.filter((item) => !item.childSlug);
  const parent = parents.find(
    (item) => item.topLevelSlug === current?.topLevelSlug
  );
  const children = categories.filter(
    (item) => item.childSlug && item.topLevelSlug === parent?.topLevelSlug
  );
  const child = current?.childSlug ? current : null;
  const parentPlaceholder = filter ? t('Alle') : t('Oberkategorie wählen');
  const childPlaceholder = filter ? t('Alle') : t('Unterkategorie wählen');
  return (
    <>
      <Field>
        <FieldLabel htmlFor={id + '-parent'}>{t('Oberkategorie')}</FieldLabel>
        <Select
          value={parent?.id ?? (filter ? 'all' : null)}
          onValueChange={(value) => onChange(value === 'all' ? null : value)}>
          <SelectTrigger id={id + '-parent'} className="w-full min-w-0">
            <SelectValue className="min-w-0 truncate">
              {parent?.name ?? parentPlaceholder}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start">
            <SelectGroup>
              {filter && (
                <SelectItem value="all">{parentPlaceholder}</SelectItem>
              )}
              {parents.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={id + '-child'}>{t('Unterkategorie')}</FieldLabel>
        <Select
          value={child?.id ?? (filter ? 'all' : null)}
          disabled={!children.length}
          onValueChange={(value) =>
            onChange(value === 'all' ? (parent?.id ?? null) : value)
          }>
          <SelectTrigger id={id + '-child'} className="w-full min-w-0">
            <SelectValue className="min-w-0 truncate">
              {child?.name ??
                (parent && !children.length
                  ? t('Keine Unterkategorien')
                  : childPlaceholder)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start">
            <SelectGroup>
              {filter && (
                <SelectItem value="all">{childPlaceholder}</SelectItem>
              )}
              {children.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </>
  );
}

type NewPostProps = {
  categories: VaultEntryCategoryOption[];
  initialCategoryId?: string | null;
  onChoose?: (id: string) => void;
};

function newEntryPath(id: string) {
  return '/vault/entries/new?categoryId=' + encodeURIComponent(id);
}

export function NewPostButton({
  categories,
  initialCategoryId,
  onChoose,
}: NewPostProps) {
  const { t, href } = useCopy();
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(onChoose));
  const [selected, setSelected] = useState(initialCategoryId ?? null);
  const preselected = categories.find(
    (item) => item.id === initialCategoryId && item.childSlug
  );
  if (!onChoose && preselected) {
    return (
      <Button
        nativeButton={false}
        render={<Link href={href(newEntryPath(preselected.id))} />}>
        <HugeiconsIcon aria-hidden icon={Add01Icon} />
        {t('Neuer Eintrag')}
      </Button>
    );
  }
  const valid = categories.find(
    (item) => item.id === selected && item.childSlug
  );
  const parent = categories.find((item) => item.id === selected);
  const missingChildren = !categories.some(
    (item) =>
      item.childSlug && (!parent || item.topLevelSlug === parent.topLevelSlug)
  );
  function choose() {
    if (!valid) return;
    if (onChoose) onChoose(valid.id);
    else router.push(href(newEntryPath(valid.id)));
    setOpen(false);
  }

  return (
    <FormDialog
      title={t('Neuer Eintrag')}
      trigger={
        <Button type="button">
          <HugeiconsIcon aria-hidden icon={Add01Icon} />
          {onChoose ? t('Kategorie wählen') : t('Neuer Eintrag')}
        </Button>
      }
      open={open}
      onOpenChange={(next) => {
        if (next) setSelected(initialCategoryId ?? null);
        setOpen(next);
      }}
      footer={
        <Button type="button" disabled={!valid} onClick={choose}>
          {t('Editor öffnen')}
        </Button>
      }>
      <div className="grid gap-5">
        <EntryCategoryFields
          categories={categories}
          categoryId={selected}
          onChange={setSelected}
        />
        {missingChildren && (
          <Link
            className="text-sm text-primary underline underline-offset-4"
            href={href('/vault/categories')}>
            {t('Unterkategorie anlegen')}
          </Link>
        )}
      </div>
    </FormDialog>
  );
}
