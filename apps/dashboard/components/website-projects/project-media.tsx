'use client';

import type {
  ProjectDraft,
  ProjectLocale,
} from '@bubbles/website-content/projects';

import { useRef, useState } from 'react';

import Image from 'next/image';

import {
  ArrowUpRight01Icon,
  File01Icon,
  HugeiconsIcon,
  Upload01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldDescription, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { measureProjectCopy } from '@bubbles/website-content/project-copy';
import { mascotNames, webDestination } from '@bubbles/website-content/projects';

export function ProjectCover({
  image,
  website,
  alt = '',
}: {
  image?: string;
  website: string;
  alt?: string;
}) {
  const [failed, setFailed] = useState<string>();
  if (!image || failed === image)
    return (
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
        <HugeiconsIcon icon={File01Icon} className="size-6" />
        <span className="sr-only">
          {image ? 'Bild nicht verfügbar' : 'Kein Bild'}
        </span>
      </span>
    );
  return (
    <Image
      alt={alt}
      src={image.startsWith('/') ? website + image : image}
      unoptimized
      fill
      className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.035]"
      onError={() => setFailed(image)}
    />
  );
}

type Props = {
  draft: ProjectDraft;
  language: ProjectLocale;
  website: string;
  change: (patch: Partial<ProjectDraft>) => void;
  uploading: boolean;
  onUploading: (value: boolean) => void;
};

/** The only request made here is an explicit file selection. Removing a reference never deletes an asset. */
export function ProjectMedia({
  draft,
  language,
  website,
  change,
  uploading,
  onUploading,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const { pin, copy, mascotId, title, image, alt, live, github } = draft;
  const field = pin ? 'featuredDescription' : 'shortDescription';
  const preview = measureProjectCopy(
    field,
    copy[language][field],
    mascotId ? mascotNames[mascotId] : title
  ).text;
  const locale = language === 'de' ? 'Deutsch' : 'Englisch';
  async function upload(file: File) {
    if (uploading) return;
    setError('');
    if (file.size > 4 * 1024 * 1024) {
      setError('Dein Bild darf höchstens 4 MB groß sein.');
      return;
    }
    onUploading(true);
    try {
      const body = new FormData();
      body.set('image', file);
      const response = await fetch('/api/website/projects/image', {
        method: 'POST',
        body,
        redirect: 'error',
      });
      const result = await response.json();
      if (!response.ok || !result.url) {
        setError(result.error || 'Das Bild konnte nicht hochgeladen werden.');
        return;
      }
      change({ image: result.url, alt: { de: '', en: '' } });
    } catch {
      setError('Der Upload wurde unterbrochen. Prüfe deine Verbindung.');
    } finally {
      onUploading(false);
    }
  }
  return (
    <div className="dashboard-studio-panel space-y-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg font-semibold">Vorschau</h2>
        <span className="text-sm text-muted-foreground">
          {pin ? 'Platz ' + pin : 'Weitere Projekte'} · {locale}
        </span>
      </div>
      <div className="flex flex-col gap-3" lang={language}>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-muted/50">
          <ProjectCover image={image} alt={alt[language]} website={website} />
          {!image && (
            <span className="absolute inset-x-1 top-[62%] text-center text-sm text-muted-foreground">
              {language === 'de' ? 'Kein Projektbild' : 'No project image'}
            </span>
          )}
        </div>
        <h3 className="font-heading text-xl leading-tight font-semibold wrap-anywhere">
          {title.trim() ||
            (language === 'de' ? 'Dein Projekt' : 'Your project')}
        </h3>
        <p className="leading-relaxed text-pretty wrap-anywhere whitespace-pre-line">
          {preview ||
            (language === 'de'
              ? 'Hier erscheint dein Text.'
              : 'Your text will appear here.')}
        </p>
        {((live && webDestination(live)) ||
          (github && webDestination(github, true))) && (
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
            {live && webDestination(live) && (
              <a
                href={live}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                {language === 'de' ? 'Live ansehen' : 'Visit site'}
                <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-4" />
              </a>
            )}
            {github && webDestination(github, true) && (
              <a
                href={github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                GitHub
                <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-4" />
              </a>
            )}
          </div>
        )}
      </div>
      <div className="space-y-2">
        <input
          ref={input}
          hidden
          type="file"
          aria-label="Projektbild"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void upload(file);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            aria-describedby="upload-hint"
            onClick={() => input.current?.click()}
            disabled={uploading}>
            <HugeiconsIcon icon={Upload01Icon} data-icon="inline-start" />
            {uploading
              ? 'Lädt hoch …'
              : image
                ? 'Neues Bild hochladen'
                : 'Bild hochladen'}
          </Button>
          {image && (
            <Button
              type="button"
              variant="ghost"
              disabled={uploading}
              onClick={() => {
                setError('');
                change({ image: undefined, alt: { de: '', en: '' } });
              }}>
              Bild entfernen
            </Button>
          )}
        </div>
        <p
          className="text-sm leading-relaxed text-muted-foreground"
          id="upload-hint">
          JPEG, PNG oder WebP bis 4 MB. Die Auswahl lädt das Bild direkt zu
          Cloudinary hoch. Wer den Bildlink kennt, kann es schon im Entwurf
          sehen.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      {image && (
        <Field>
          <FieldLabel htmlFor="project-alt">
            Alternativtext auf {locale}
          </FieldLabel>
          <Input
            id="project-alt"
            lang={language}
            value={alt[language]}
            maxLength={240}
            placeholder={
              language === 'de'
                ? 'Was ist auf dem Bild zu sehen?'
                : 'What does the image show?'
            }
            onChange={(event) =>
              change({ alt: { ...alt, [language]: event.target.value } })
            }
          />
          <FieldDescription>
            {image.startsWith('https://')
              ? 'Für neue Bilder vor der Veröffentlichung in beiden Sprachen ausfüllen.'
              : 'Bei rein dekorativen Bildern kannst du das Feld leer lassen.'}
          </FieldDescription>
        </Field>
      )}
    </div>
  );
}
