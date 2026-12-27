'use client';

import * as React from 'react';

import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  // The document runs the bootstrap before paint. A fresh client mount
  // already has a document and next-themes applies the preference itself.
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
      {children}
    </NextThemesProvider>
  );
}
