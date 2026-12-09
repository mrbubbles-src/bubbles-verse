'use client';

import { useState } from 'react';

import Image from 'next/image';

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
        <span aria-hidden>▧</span> Bild nicht verfügbar
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={compact ? '100px' : '(max-width: 700px) 90vw, 460px'}
      className="object-contain"
      onError={() => setFailedSrc(src)}
    />
  );
}
