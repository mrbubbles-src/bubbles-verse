'use client';

import { useState } from 'react';

import Image from 'next/image';

import { ImageOff } from 'lucide-react';

/** Displays a project thumbnail or the same-sized fallback for missing and failed images. */
export function ProjectImage({
  fallback,
  src,
  alt = '',
  compact,
}: {
  fallback: string;
  src?: string;
  alt?: string;
  compact: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || src === failedSrc) {
    return (
      <span className="image-fallback">
        <ImageOff aria-hidden /> {fallback}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      unoptimized={src.startsWith('https://')}
      fill
      sizes={
        compact
          ? '280px'
          : '(max-width: 671px) 88vw, (max-width: 1280px) 43vw, 548px'
      }
      className="object-cover"
      onError={() => setFailedSrc(src)}
    />
  );
}
