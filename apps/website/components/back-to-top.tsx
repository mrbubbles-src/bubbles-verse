'use client';

import { Button } from '@bubbles/ui/shadcn/button';
import { ArrowUp } from 'lucide-react';

import { useScrolledPast } from './use-page-scroll';

/** Offers a shortcut to the current page header after the first short scroll. */
export function BackToTop({ label }: { label: string }) {
  const visible = useScrolledPast(120);

  if (!visible) return null;

  return (
    <Button
      className="page-start-link"
      size="icon"
      role="link"
      nativeButton={false}
      aria-label={label}
      render={
        <a href="#oben">
          <span>{label}</span>
          <ArrowUp aria-hidden />
        </a>
      }
    />
  );
}
