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
function ThemeBridge({ children }: { children: React.ReactNode }) {
  const { theme, resolvedTheme, setTheme } = useNextTheme();
  const isHydrated = useHydrated();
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
  return (
    <NextThemesProvider {...props}>
      <ThemeBridge>{children}</ThemeBridge>
    </NextThemesProvider>
  );
}
