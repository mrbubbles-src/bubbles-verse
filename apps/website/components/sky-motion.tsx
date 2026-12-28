'use client';

import type { ReactNode } from 'react';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { createVisitorSequence } from './passing-planet';

/** Listen once for changes affecting all of the page's ambient animations. */
function subscribe(notify: () => void) {
  const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  preference?.addEventListener('change', notify);
  document.addEventListener('visibilitychange', notify);
  return () => {
    preference?.removeEventListener('change', notify);
    document.removeEventListener('visibilitychange', notify);
  };
}

/** A hidden page and a system motion preference both suspend decorative work. */
function shouldRest() {
  return (
    document.hidden ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

const SkySettings = createContext({
  visit: createVisitorSequence(),
  paused: false,
  daytime: false,
  resting: false,
  toggle: () => {},
});

/** Connects the skyline's pause control to all sky and sketch animations on this page. */
export function SkyMotionProvider({
  children,
  daytime = false,
}: {
  children: ReactNode;
  daytime?: boolean;
}) {
  const [visit] = useState(createVisitorSequence);
  const [paused, setPaused] = useState(false);
  const resting = useSyncExternalStore(subscribe, shouldRest, () => false);
  const value = useMemo(
    () => ({
      paused,
      daytime,
      visit,
      resting,
      toggle: () => setPaused((current) => !current),
    }),
    [daytime, paused, resting, visit]
  );
  return <SkySettings.Provider value={value}>{children}</SkySettings.Provider>;
}

/** Suspend offscreen scenes, optionally waiting until a drawing has cleared the viewport edge. */
export function useSkyScene<T extends Element>({
  initiallyVisible = false,
  rootMargin = '0px',
}: { initiallyVisible?: boolean; rootMargin?: string } = {}) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(initiallyVisible);
  const { daytime, paused, resting, toggle, visit } = useContext(SkySettings);
  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setVisible(entry.isIntersecting);
      },
      { rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rootMargin]);
  return {
    ref,
    daytime,
    paused,
    visible,
    toggle,
    visit,
    still: !visible || paused || resting,
  };
}
