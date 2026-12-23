'use client';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { getCldImageUrl } from 'next-cloudinary';

import type { MarkdownImageProps } from './markdown-image';
import { isSafeMarkdownUrl } from '../../lib/markdown-url';
import { MarkdownCldImage } from './markdown-cld-image';

/** Render the same figure in previews and on the server without starting a client fetch for a blur. */
export function MarkdownPreviewImage({
  url,
  caption,
  original_filename,
  public_id,
  width,
  height,
  blurDataURL,
}: MarkdownImageProps & { blurDataURL?: string }) {
  const en = useLanguage('de') === 'en';
  const directUrl = url && isSafeMarkdownUrl(url, true) ? url : undefined;
  if (!directUrl && !public_id) return null;
  const imageHref =
    directUrl || (public_id && getCldImageUrl({ src: public_id }));
  const description = caption || original_filename;
  const alt =
    description || (en ? 'Article illustration' : 'Abbildung zum Artikel');
  const imageProps = {
    width,
    height,
    className: 'rounded-md shadow-md active:shadow-none',
  };

  return (
    <figure className="mx-auto my-8 w-fit">
      <a
        href={imageHref}
        target="_blank"
        rel="noopener noreferrer"
        className="transition-[filter] duration-300 ease-in-out hover:brightness-90 hover:grayscale-25 motion-reduce:transition-none">
        {public_id ? (
          <MarkdownCldImage
            {...imageProps}
            alt={alt}
            src={directUrl || public_id}
            sizes="100vw"
            placeholder={blurDataURL ? 'blur' : undefined}
            blurDataURL={blurDataURL}
          />
        ) : (
          <img
            {...imageProps}
            alt={alt}
            src={directUrl}
            loading="lazy"
            decoding="async"
          />
        )}
        <span className="sr-only">
          {en
            ? 'Open full-size image in a new tab'
            : 'In voller Größe in einem neuen Tab öffnen'}
        </span>
      </a>
      <figcaption className="mt-2 text-center text-sm text-muted-foreground">
        {description && (
          <>
            {description}
            <br />
          </>
        )}
        <span aria-hidden="true">
          {en ? 'Open full-size image' : 'Bild in voller Größe öffnen'}
        </span>
      </figcaption>
    </figure>
  );
}
