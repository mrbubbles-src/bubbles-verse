'use client';

import { useSyncExternalStore } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { ArrowUp } from 'lucide-react';

/** Tracks the scroll threshold even when the browser restores an earlier scroll position. */
function subscribe(notify: () => void) {
  window.addEventListener('scroll', notify, { passive: true });
  return () => window.removeEventListener('scroll', notify);
}

/** Offers a shortcut to the current page header after the first short scroll. */
export function BackToTop({ label }: { label: string }) {
  const visible = useSyncExternalStore(
    subscribe,
    () => window.scrollY >= 120,
    () => false
  );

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
