'use client';

import type { ReactNode } from 'react';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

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
  paused: false,
  resting: false,
  toggle: () => {},
});

/** Connects the skyline's pause control to all sky and sketch animations on this page. */
export function SkyMotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const resting = useSyncExternalStore(subscribe, shouldRest, () => false);
  return (
    <SkySettings.Provider
      value={{
        paused,
        resting,
        toggle: () => setPaused((current) => !current),
      }}>
      {children}
    </SkySettings.Provider>
  );
}

/** Keeps a scene still when it is offscreen, independently of the visitor's pause choice. */
export function useSkyScene<T extends Element>(initiallyVisible = false) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(initiallyVisible);
  const { paused, resting, toggle } = useContext(SkySettings);
  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setVisible(entry.isIntersecting);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, paused, toggle, still: !visible || paused || resting };
}
