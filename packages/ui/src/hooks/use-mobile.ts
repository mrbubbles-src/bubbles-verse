'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

const MOBILE_BREAKPOINT = 768;
const serverSnapshot = () => false;

/** Follow a single media query below the supplied pixel breakpoint. SSR starts on desktop. */
export function useIsMobile(breakpoint = MOBILE_BREAKPOINT) {
  const media = useMemo(
    () =>
      typeof window === 'undefined'
        ? undefined
        : window.matchMedia?.(`(max-width: ${breakpoint - 1}px)`),
    [breakpoint]
  );
  const subscribe = useCallback(
    (notify: () => void) => {
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    [media]
  );
  return useSyncExternalStore(
    subscribe,
    () => media?.matches ?? false,
    serverSnapshot
  );
}
