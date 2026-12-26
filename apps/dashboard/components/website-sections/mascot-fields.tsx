'use client';

import type { ProjectLocale } from '@bubbles/website-content/projects';
import type { MascotDraft } from '@bubbles/website-content/sections';

import { useState } from 'react';

import Image from 'next/image';

import { FavouriteIcon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Field, FieldGroup, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Textarea } from '@bubbles/ui/shadcn/textarea';

import { useCopy } from '@/i18n/client';

export function MascotArtwork({
  image,
  alt,
  website,
}: {
  image?: string;
  alt: string;
  website: string;
}) {
  const { t } = useCopy();

  const [failed, setFailed] = useState<string>();
  if (!image || failed === image)
    return (
      <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
        <HugeiconsIcon icon={FavouriteIcon} className="size-8" />
        {image ? t('Bild nicht verfügbar') : t('Noch kein Bild')}
      </span>
    );
  return (
    <Image
      alt={alt}
      src={image.startsWith('/') ? website + image : image}
      fill
      unoptimized
      onError={() => setFailed(image)}
      className="object-contain motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-3"
    />
  );
}

export function MascotFields({
  draft,
  language,
  change,
}: {
  draft: MascotDraft;
  language: ProjectLocale;
  change: (draft: MascotDraft) => void;
}) {
  const { t } = useCopy();

  const copy = draft.copy[language];
  function update(patch: Partial<typeof copy>) {
    change({
      ...draft,
      copy: { ...draft.copy, [language]: { ...copy, ...patch } },
    });
  }
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="mascot-name">Name</FieldLabel>
        <Input
          id="mascot-name"
          value={draft.name}
          maxLength={32}
          placeholder={t('Name des Maskottchens')}
          onChange={(e) => change({ ...draft, name: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="mascot-alt">{t('Alternativtext')}</FieldLabel>
        <Textarea
          id="mascot-alt"
          lang={language}
          value={copy.alt ?? ''}
          maxLength={240}
          rows={2}
          placeholder={
            language === 'de'
              ? 'Wie sieht die Figur aus?'
              : 'What does the character look like?'
          }
          onChange={(e) => update({ alt: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="mascot-line">{t('Zitat')}</FieldLabel>
        <Input
          id="mascot-line"
          lang={language}
          value={copy.line}
          maxLength={100}
          placeholder={
            language === 'de'
              ? '„Was sage ich immer?“'
              : '“What do I always say?”'
          }
          onChange={(e) => update({ line: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="mascot-story">{t('Geschichte')}</FieldLabel>
        <Textarea
          id="mascot-story"
          lang={language}
          className="min-h-36"
          value={copy.story}
          maxLength={600}
          onChange={(e) => update({ story: e.target.value })}
        />
      </Field>
    </FieldGroup>
  );
}
