'use client';

import { useEffect, useId, useMemo, useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import {
  Field,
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
import { Controller, useForm, useWatch } from 'react-hook-form';

import type {
  EditorFormProps,
  MarkdownEditorInitialData,
  MarkdownEditorSlugStrategyInput,
  MarkdownEditorSlugStrategyResult,
  MarkdownEditorStatus,
} from '../types/editor';
import { useDraftAutosave } from '../hooks/use-draft-autosave';
import { useCopy } from '../i18n/client';
import { clearCreateDraft, clearEditDraft } from '../lib/draft-storage';
import { serializeToMdx } from '../lib/serialize-to-mdx';
import {
  generateSlug,
  getHeaderLevelOneTitle,
  joinSlugSegments,
  normalizeSlugPath,
} from '../lib/slug-utils';
import { TagPicker } from './tag-picker';

type EditorFormValues = {
  description: string;
  slug: string;
  slugManuallyEdited: boolean;
  status: MarkdownEditorStatus;
  tagsText: string;
  title: string;
};

/**
 * Convert a comma-separated tags field into the package payload shape.
 *
 * @param value - Raw input value from the tags text field.
 * @returns Trimmed tag list without empty entries.
 */
function parseTags(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

/**
 * Build the default RHF state from normalized package metadata.
 *
 * @param initialData - Initial metadata envelope passed into the shared editor.
 * @returns Stable default values for the package-level metadata form.
 */
function buildDefaultValues(
  initialData?: MarkdownEditorInitialData
): EditorFormValues {
  return {
    description: initialData?.description ?? '',
    slug: initialData?.slug ?? '',
    slugManuallyEdited:
      initialData?.slugManuallyEdited ?? Boolean(initialData?.slug),
    status: initialData?.status ?? 'unpublished',
    tagsText: (initialData?.tags ?? []).join(', '),
    title: initialData?.title ?? '',
  };
}

/**
 * Normalize a slug strategy result into the final path string.
 *
 * @param result - Raw strategy result from the app-provided hook.
 * @returns Normalized slug path compatible with package persistence.
 */
function normalizeSlugStrategyResult(
  result: MarkdownEditorSlugStrategyResult
): string {
  if (typeof result === 'string') {
    return normalizeSlugPath(result);
  }

  return joinSlugSegments([...result]);
}

/**
 * Resolve the default-form slug from either the package fallback or an
 * app-provided slug strategy.
 *
 * @param props - Title plus the current package context for slug derivation.
 * @returns Normalized slug or an empty string when no title is available.
 */
function resolveDerivedSlug({
  context,
  editorContent,
  initialData,
  isEditMode,
  slugStrategy,
  title,
}: MarkdownEditorSlugStrategyInput & {
  slugStrategy?: EditorFormProps['slugStrategy'];
}): string {
  if (!title) {
    return '';
  }

  if (!slugStrategy) {
    return generateSlug(title);
  }

  return normalizeSlugStrategyResult(
    slugStrategy({
      context,
      editorContent,
      initialData,
      isEditMode,
      title,
    })
  );
}

function scopedSlug(path: string, prefix?: string, existing?: string) {
  if (!prefix) return normalizeSlugPath(path);
  const leaf = generateSlug(path.split('/').at(-1) ?? '');
  if (existing && leaf === existing.split('/').at(-1)) return existing;
  return leaf ? `${prefix}/${leaf}` : '';
}

/** Manage draft ownership and keep editable metadata synchronized with the current document. */
function useEditorMetadata({
  draftMetadata,
  draftStorage,
  draftStorageScope,
  editorContent,
  editorOutput,
  editorReady,
  initialData,
  isEditMode,
  onSuccess,
  slugPrefix,
  existingSlug,
  slugStrategy,
  slugStrategyContext,
}: EditorFormProps) {
  'use no memo';
  // React Hook Form's mutable controller fields must rerender on each edit.
  const { t } = useCopy();

  const defaultValues = useMemo(
    () => buildDefaultValues(initialData),
    [initialData]
  );
  const [draftSavingDisabledSessionId, setDraftSavingDisabledSessionId] =
    useState<string | null>(null);
  const form = useForm<EditorFormValues>({
    defaultValues,
  });
  const {
    control,
    formState: { isSubmitting, errors },
    setError,
    getValues,
    handleSubmit,
    reset,
    setValue,
  } = form;
  const description = useWatch({ control, name: 'description' }) ?? '';
  const slug = useWatch({ control, name: 'slug' }) ?? '';
  const slugManuallyEdited = useWatch({ control, name: 'slugManuallyEdited' });
  const status = useWatch({ control, name: 'status' }) ?? 'unpublished';
  const tagsText = useWatch({ control, name: 'tagsText' }) ?? '';
  const title = useWatch({ control, name: 'title' }) ?? '';
  const formSessionId = useMemo(
    () =>
      `${draftStorageScope ?? ''}:${isEditMode ? 'edit' : 'create'}:${JSON.stringify(defaultValues)}`,
    [defaultValues, draftStorageScope, isEditMode]
  );
  const draftSavingDisabled = draftSavingDisabledSessionId === formSessionId;
  const derivedTitle = useMemo(
    () => getHeaderLevelOneTitle(editorContent),
    [editorContent]
  );
  const titleDisplay =
    derivedTitle ?? (title || t('The first H1 block becomes the entry title.'));

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  useEffect(() => {
    let cancelled = false;

    if (!editorReady) {
      return () => {
        cancelled = true;
      };
    }

    const syncDerivedMetadata = async () => {
      const content = editorContent ?? (await editorOutput());

      if (cancelled || !content) {
        return;
      }

      const nextDerivedTitle = getHeaderLevelOneTitle(content);

      if (nextDerivedTitle) {
        setValue('title', nextDerivedTitle, {
          shouldDirty: false,
          shouldTouch: false,
        });

        if (!getValues('slugManuallyEdited')) {
          setValue(
            'slug',
            scopedSlug(
              resolveDerivedSlug({
                context: slugStrategyContext,
                editorContent: content,
                initialData,
                isEditMode,
                slugStrategy,
                title: nextDerivedTitle,
              }),
              slugPrefix
            ),
            {
              shouldDirty: false,
              shouldTouch: false,
            }
          );
        }

        return;
      }

      setValue('title', '', {
        shouldDirty: false,
        shouldTouch: false,
      });

      if (!getValues('slugManuallyEdited')) {
        setValue('slug', '', {
          shouldDirty: false,
          shouldTouch: false,
        });
      }
    };

    void syncDerivedMetadata();

    return () => {
      cancelled = true;
    };
  }, [
    editorContent,
    editorOutput,
    editorReady,
    getValues,
    initialData,
    isEditMode,
    setValue,
    slugPrefix,
    slugStrategy,
    slugStrategyContext,
  ]);

  useDraftAutosave({
    disabled: draftSavingDisabled,
    draftMetadata,
    draftStorage,
    draftStorageScope,
    editorContent,
    formValues: {
      description,
      slug,
      slugManuallyEdited,
      status,
      tags: parseTags(tagsText),
      title: draftStorage ? (derivedTitle ?? '') : title,
    },
    initialData,
    isEditMode,
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!editorReady) {
      return;
    }

    const output = await editorOutput();

    if (!output) {
      return;
    }

    const normalizedTitle = getHeaderLevelOneTitle(output) ?? values.title;
    const normalizedSlug = scopedSlug(values.slug, slugPrefix, existingSlug);
    setValue('slug', normalizedSlug, {
      shouldDirty: false,
      shouldTouch: false,
    });

    if (!onSuccess) {
      return;
    }

    setDraftSavingDisabledSessionId(formSessionId);

    try {
      await Promise.resolve(
        onSuccess({
          description: values.description.trim(),
          editorContent: output,
          isEditMode,
          serializedContent: serializeToMdx(output),
          slug: normalizedSlug,
          status: values.status,
          tags: parseTags(values.tagsText),
          title: normalizedTitle,
        })
      );

      if (draftStorage) {
        draftStorage.clear();
        return;
      }

      if (isEditMode) {
        clearEditDraft(draftStorageScope);
        return;
      }

      clearCreateDraft(draftStorageScope);
    } catch {
      setDraftSavingDisabledSessionId(null);
      setError('root.submit', { message: t('Save failed. Please try again.') });
    }
  });

  return {
    control,
    isSubmitting,
    setValue,
    titleDisplay,
    onSubmit,
    submitError: errors.root?.submit?.message,
  };
}

/**
 * Default metadata form rendered by `MarkdownEditor` when no `renderForm`
 * override is provided.
 *
 * The form keeps the reference title/slug flow intact while using
 * `react-hook-form` for field state and the current shadcn `Field` building
 * blocks for presentation.
 *
 * @param props - Current editor state, submit callback, and optional slug strategy.
 * @returns Metadata form for the shared markdown editor surface.
 */
export function EditorForm(props: EditorFormProps) {
  'use no memo';
  // Controlled inputs must reflect every field update from React Hook Form.
  const { t } = useCopy();
  const { isEditMode, editorReady, slugPrefix, existingSlug, tagSuggestions } =
    props;
  const {
    control,
    isSubmitting,
    setValue,
    titleDisplay,
    onSubmit,
    submitError,
  } = useEditorMetadata(props);
  const statusLabelId = useId();
  const slugId = useId();
  const descriptionId = useId();
  const tagsId = useId();
  const statusId = useId();
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          {isEditMode ? t('Edit entry metadata') : t('Entry metadata')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <FieldGroup className="grid min-w-0 items-start gap-5 md:grid-cols-2">
            <Field>
              <FieldLabel>{t('Title')}</FieldLabel>
              <div className="min-h-9 rounded-xs bg-input/20 px-3 py-2 text-sm wrap-anywhere">
                {titleDisplay}
              </div>
            </Field>

            <Controller
              control={control}
              name="slug"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor={slugId}>{t('Slug')}</FieldLabel>
                  <Input
                    {...field}
                    id={slugId}
                    placeholder="story-driven-editor"
                    value={
                      slugPrefix ? field.value.split('/').at(-1) : field.value
                    }
                    onBlur={() => {
                      const normalizedSlug = scopedSlug(
                        field.value,
                        slugPrefix,
                        existingSlug
                      );

                      if (normalizedSlug !== field.value) {
                        field.onChange(normalizedSlug);
                      }

                      field.onBlur();
                    }}
                    onChange={(event) => {
                      setValue(
                        'slugManuallyEdited',
                        Boolean(event.target.value)
                      );
                      const value = event.target.value;
                      field.onChange(
                        slugPrefix && value
                          ? `${slugPrefix}/${value.replaceAll('/', '-')}`
                          : value
                      );
                    }}
                  />
                  <FieldDescription className="wrap-anywhere">
                    {slugPrefix
                      ? `/${scopedSlug(field.value, slugPrefix, existingSlug) || slugPrefix + '/'}`
                      : t(
                          'The URL follows the title until you change it manually.'
                        )}
                  </FieldDescription>
                </Field>
              )}
            />

            <Field className="md:col-span-2">
              <FieldLabel htmlFor={descriptionId}>
                {t('Description')}
              </FieldLabel>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <Textarea
                    {...field}
                    id={descriptionId}
                    rows={4}
                    value={field.value ?? ''}
                  />
                )}
              />
              <FieldDescription>
                {t('Optional summary for link previews and search results.')}
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor={tagsId}>{t('Tags')}</FieldLabel>
              <Controller
                control={control}
                name="tagsText"
                render={({ field }) =>
                  tagSuggestions ? (
                    <TagPicker
                      id={tagsId}
                      tags={parseTags(field.value)}
                      suggestions={tagSuggestions}
                      onChange={(tags) => field.onChange(tags.join(', '))}
                    />
                  ) : (
                    <Input
                      {...field}
                      id={tagsId}
                      placeholder="nextjs, mdx, editorjs"
                      value={field.value ?? ''}
                    />
                  )
                }
              />
              {!tagSuggestions && (
                <FieldDescription>
                  {t('Separate tags with commas.')}
                </FieldDescription>
              )}
            </Field>

            <Field>
              <FieldLabel id={statusLabelId}>{t('Status')}</FieldLabel>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                    }}>
                    <SelectTrigger
                      className="w-full"
                      aria-labelledby={statusLabelId}
                      id={statusId}>
                      <SelectValue>
                        {field.value === 'published'
                          ? t('Published')
                          : t('Unpublished')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="unpublished">
                          {t('Unpublished')}
                        </SelectItem>
                        <SelectItem value="published">
                          {t('Published')}
                        </SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </FieldGroup>

          {submitError && (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          )}
          <div className="flex justify-end">
            <Button disabled={!editorReady || isSubmitting} type="submit">
              {t('Save')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
