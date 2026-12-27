'use client';

import type { ReactElement, ReactNode } from 'react';

import { isValidElement, useState } from 'react';

import { CategoryIcon } from '@bubbles/ui/components/category-icon';
import { FormDialogContent } from '@bubbles/ui/components/form-dialog';
import {
  categoryIconKey,
  categoryIconLabels,
  isCategoryIconKey,
} from '@bubbles/ui/lib/category-icons';
import { Add01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Dialog, DialogFooter, DialogTrigger } from '@bubbles/ui/shadcn/dialog';
import {
  Field,
  FieldContent,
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

import { createVaultCategoryAction } from '@/app/[lang]/(dashboard)/vault/categories/actions';
import { useCopy } from '@/i18n/client';

type CategoryDialogProps = {
  action: (formData: FormData) => void | Promise<void>;
  description: string;
  dialogId: string;
  parentOptions: Array<{ id: string; name: string }>;
  submitLabel: string;
  suggestions?: ReadonlyMap<string | null, number>;
  title: string;
  trigger: ReactElement;
  initialValues?: {
    description?: string;
    iconKey?: string | null;
    updatedAt?: string;
    id?: string;
    name?: string;
    parentId?: string | null;
    slug?: string;
    sortOrder?: number;
  };
  fixedParent?: {
    id: string;
    name: string;
  } | null;
};

// One dialog for the entire tree. Base UI tracks the active button and restores focus.
export function CategoryDialogs({ children }: { children: ReactNode }) {
  return (
    <Dialog>
      {({ payload }) => (
        <>
          {children}
          {isValidElement(payload) ? payload : null}
        </>
      )}
    </Dialog>
  );
}

export function CategoryDialogTrigger({
  description,
  title,
  trigger,
  ...form
}: CategoryDialogProps) {
  return (
    <DialogTrigger
      render={trigger}
      payload={
        <FormDialogContent
          title={title}
          description={description}
          size="lg"
          className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto overscroll-contain wrap-anywhere [&>[data-slot=dialog-close]]:right-3">
          <CategoryForm {...form} />
        </FormDialogContent>
      }
    />
  );
}

// The dialog portal mounts this form and its parent choices only while open.
function CategoryForm({
  action,
  dialogId,
  fixedParent,
  initialValues,
  parentOptions,
  submitLabel,
  suggestions,
}: Omit<CategoryDialogProps, 'description' | 'title' | 'trigger'>) {
  const { t, label } = useCopy();
  const defaultParentId = fixedParent?.id ?? initialValues?.parentId ?? 'root';
  const [selectedParentId, setSelectedParentId] = useState(defaultParentId);
  const [icon, setIcon] = useState(
    isCategoryIconKey(initialValues?.iconKey) ? initialValues.iconKey : 'auto'
  );
  const [slug, setSlug] = useState(initialValues?.slug ?? '');
  const [name, setName] = useState(initialValues?.name ?? '');
  const hasIconField = selectedParentId === 'root';
  const canSaveIcons =
    process.env.NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED === '1';
  const previewOnly = hasIconField && !canSaveIcons && icon !== 'auto';
  const changesPath =
    initialValues?.id &&
    (selectedParentId !== defaultParentId || slug !== initialValues.slug);
  const [enteredOrder, setEnteredOrder] = useState<string>();
  const suggestedOrder =
    suggestions?.get(selectedParentId === 'root' ? null : selectedParentId) ??
    1;
  const selectedParentLabel =
    fixedParent?.name ??
    parentOptions.find((option) => option.id === selectedParentId)?.name ??
    t('Keine Oberkategorie');

  return (
    <form action={action} className="flex flex-col gap-4">
      {initialValues?.id ? (
        <>
          <input type="hidden" name="id" value={initialValues.id} />
          <input
            type="hidden"
            name="updatedAt"
            value={initialValues.updatedAt}
          />
          <input
            type="hidden"
            name="previousOrder"
            value={initialValues.sortOrder}
          />
        </>
      ) : null}

      {fixedParent ? (
        <input type="hidden" name="parentId" value={fixedParent.id} />
      ) : null}

      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {fixedParent ? (
          <Field className="sm:col-span-2">
            <FieldLabel>{t('Übergeordnete Kategorie')}</FieldLabel>
            <FieldContent>
              <div className="rounded-md bg-muted/30 px-3 py-2 text-sm">
                {fixedParent.name}
              </div>
            </FieldContent>
          </Field>
        ) : (
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={`${dialogId}-parent`}>
              {t('Übergeordnete Kategorie')}
            </FieldLabel>
            <FieldContent>
              <Select
                value={selectedParentId}
                name="parentId"
                onValueChange={(value) => {
                  setSelectedParentId(value ?? 'root');
                  setEnteredOrder(undefined);
                }}>
                <SelectTrigger id={`${dialogId}-parent`} className="w-full">
                  <SelectValue>{selectedParentLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectItem value="root">
                      {t('Keine Oberkategorie')}
                    </SelectItem>
                    {parentOptions
                      .filter((option) => option.id !== initialValues?.id)
                      .map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.name}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>
                {t(
                  'Nur Kategorien ohne Unterkategorien lassen sich einer anderen Kategorie zuordnen.'
                )}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}

        <Field className={hasIconField ? undefined : 'sm:col-span-2'}>
          <FieldLabel htmlFor={`${dialogId}-name`}>Name</FieldLabel>
          <FieldContent>
            <Input
              id={`${dialogId}-name`}
              name="name"
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              maxLength={80}
              required
              placeholder={t('z. B. Rendering')}
            />
          </FieldContent>
        </Field>

        {hasIconField && (
          <Field>
            <FieldLabel htmlFor={`${dialogId}-icon`}>{t('Symbol')}</FieldLabel>
            <Select
              value={icon}
              name={canSaveIcons ? 'iconKey' : undefined}
              onValueChange={(key) =>
                setIcon(isCategoryIconKey(key) ? key : 'auto')
              }>
              <SelectTrigger id={`${dialogId}-icon`} className="w-full">
                <SelectValue className="flex min-w-0 items-center gap-2">
                  <CategoryIcon
                    name={categoryIconKey(
                      icon,
                      (slug || name).trim().toLowerCase().replace(/\W+/g, '-')
                    )}
                  />
                  {isCategoryIconKey(icon)
                    ? label(categoryIconLabels[icon])
                    : t('Automatisch')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectItem value="auto">{t('Automatisch')}</SelectItem>
                  {Object.entries(categoryIconLabels).map(
                    ([key, title]) =>
                      isCategoryIconKey(key) && (
                        <SelectItem key={key} value={key}>
                          <CategoryIcon name={key} /> {label(title)}
                        </SelectItem>
                      )
                  )}
                </SelectGroup>
              </SelectContent>
            </Select>
            {previewOnly && (
              <FieldDescription role="status">
                {t(
                  'Symbolvorschau. Bis zur Datenbankaktualisierung kannst du nur „Automatisch“ speichern.'
                )}
              </FieldDescription>
            )}
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor={`${dialogId}-slug`}>Slug</FieldLabel>
          <FieldContent>
            <Input
              id={`${dialogId}-slug`}
              name="slug"
              value={slug}
              onChange={(event) => setSlug(event.currentTarget.value)}
              maxLength={120}
              placeholder="Optional"
            />
            <FieldDescription>
              {t('Leer lassen, dann wird der Slug automatisch erzeugt.')}
            </FieldDescription>
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${dialogId}-sort-order`}>
            {t('Sortierwert')}
          </FieldLabel>
          <FieldContent>
            <Input
              id={`${dialogId}-sort-order`}
              type="number"
              name="sortOrder"
              min={-999}
              max={999}
              required
              value={
                enteredOrder ??
                String(
                  selectedParentId === defaultParentId
                    ? (initialValues?.sortOrder ?? suggestedOrder)
                    : suggestedOrder
                )
              }
              onChange={(event) => setEnteredOrder(event.currentTarget.value)}
              aria-describedby={dialogId + '-sort-help'}
            />
            <FieldDescription id={dialogId + '-sort-help'}>
              {t('Kleinere Werte zuerst. Bei Gleichstand zählt der Name.')}
            </FieldDescription>
          </FieldContent>
        </Field>

        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={`${dialogId}-description`}>
            {t('Beschreibung')}
          </FieldLabel>
          <FieldContent>
            <Textarea
              id={`${dialogId}-description`}
              name="description"
              defaultValue={initialValues?.description ?? ''}
              rows={4}
              className="min-h-28"
              placeholder={t(
                'Kurzer redaktioneller Kontext für diese Kategorie.'
              )}
            />
          </FieldContent>
        </Field>
      </FieldGroup>

      {changesPath && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(
            'Die Links der zugehörigen Beiträge ändern sich mit. Bisherige Links führen danach nicht mehr zum Beitrag.'
          )}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={previewOnly}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function NewCategoryButton({
  parentOptions,
  suggestions,
  variant = 'default',
}: Pick<CategoryDialogProps, 'parentOptions' | 'suggestions'> & {
  variant?: 'default' | 'secondary';
}) {
  const { t } = useCopy();
  return (
    <CategoryDialogs>
      <CategoryDialogTrigger
        action={createVaultCategoryAction}
        suggestions={suggestions}
        dialogId="vault-category-create"
        title={t('Neue Kategorie')}
        description={t(
          'Lege eine neue Oberkategorie oder direkte Unterkategorie an.'
        )}
        submitLabel={t('Kategorie anlegen')}
        parentOptions={parentOptions}
        trigger={
          <Button type="button" variant={variant}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            {t('Neue Kategorie')}
          </Button>
        }
      />
    </CategoryDialogs>
  );
}
