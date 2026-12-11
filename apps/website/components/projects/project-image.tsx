'use client';

import { useState } from 'react';

import Image from 'next/image';

import { ImageOff } from 'lucide-react';

/** Displays a project thumbnail or the same-sized fallback for missing and failed images. */
export function ProjectImage({
  src,
  compact,
}: {
  src?: string;
  compact: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || src === failedSrc) {
    return (
      <span className="image-fallback">
        <ImageOff aria-hidden /> Bild nicht verfügbar
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={
        compact
          ? '128px'
          : '(max-width: 767px) 88vw, (max-width: 1280px) 43vw, 540px'
      }
      className="object-cover"
      onError={() => setFailedSrc(src)}
    />
  );
}
