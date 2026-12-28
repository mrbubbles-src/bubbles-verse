'use client';

import * as React from 'react';

import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';
import {
  ThemeProviderProps as NextThemeProviderProps,
  ThemeProvider as NextThemesProvider,
  useTheme as useNextTheme,
} from 'next-themes';

import type { ThemeProviderValue } from './use-theme';
import { ThemeProviderContext } from './use-theme';

/** Publish the selected preference and effective palette without notifying consumers on unrelated renders. */
function ThemeBridge({
  children,
  storageKey,
}: {
  children: React.ReactNode;
  storageKey: string;
}) {
  const { theme, resolvedTheme, setTheme } = useNextTheme();
  const isHydrated = useHydrated();

  // An App Router layout can return from a hidden Activity with an old
  // next-themes state. Reconcile on reveal, before painting the cached page.
  const restorePreference = React.useEffectEvent(() => {
    let saved: string | null;
    try {
      saved = window.localStorage.getItem(storageKey);
    } catch {
      return;
    }
    if (
      saved !== theme &&
      (saved === 'light' || saved === 'dark' || saved === 'system')
    ) {
      setTheme(saved);
    }
  });
  React.useLayoutEffect(() => {
    restorePreference();
  }, []);

  const value = React.useMemo<ThemeProviderValue>(
    () => ({
      theme: theme === 'light' || theme === 'dark' ? theme : 'system',
      setTheme,
      resolvedTheme: (resolvedTheme ?? theme) === 'light' ? 'light' : 'dark',
      isHydrated,
    }),
    [theme, resolvedTheme, setTheme, isHydrated]
  );

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

/**
 * Wraps `next-themes` and exposes theme state through `ThemeProviderContext`.
 * Use at the app root and pass the same props supported by `next-themes`.
 */
export function ThemeProvider({
  children,
  ...props
}: NextThemeProviderProps & { children: React.ReactNode }) {
  // Only the server document needs the pre-paint bootstrap. A client-side
  // locale navigation already has a themed document and a live provider.
  const hydrated = useHydrated();
  const [clientMount] = React.useState(hydrated);
  return (
    <NextThemesProvider
      {...props}
      scriptProps={
        clientMount
          ? { ...props.scriptProps, type: 'text/plain' }
          : props.scriptProps
      }>
      <ThemeBridge storageKey={props.storageKey ?? 'theme'}>
        {children}
      </ThemeBridge>
    </NextThemesProvider>
  );
}
