'use client';

import { useSyncExternalStore } from 'react';

/** Watches the document scroll position without blocking touch or wheel input. */
export function subscribeToPageScroll(notify: () => void) {
  window.addEventListener('scroll', notify, { passive: true });
  return () => window.removeEventListener('scroll', notify);
}

const skipScroll = () => () => {};

/** Re-render only when crossing a distance in pixels. Zero needs no scroll listener. */
export function useScrolledPast(distance: number) {
  return useSyncExternalStore(
    distance === 0 ? skipScroll : subscribeToPageScroll,
    () => distance === 0 || window.scrollY >= distance,
    () => distance === 0
  );
}
