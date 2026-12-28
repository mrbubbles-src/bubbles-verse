'use client';

import type { ReactNode } from 'react';

import { useTheme } from '@bubbles/theme';
import { LazyMotion } from 'motion/react';

import { SkyMotionProvider } from './sky-motion';

/** The moving underline needs layout projection in addition to the chevron's SVG animation. */
async function loadInteractions() {
  const { domMax } = await import('motion/react');
  return domMax;
}

/** Share one lazy feature set across header, mascot tabs and career disclosures. */
export function InteractionMotion({ children }: { children: ReactNode }) {
  const { resolvedTheme, isHydrated } = useTheme();
  return (
    <LazyMotion features={loadInteractions} strict>
      <SkyMotionProvider daytime={isHydrated && resolvedTheme === 'light'}>
        {children}
      </SkyMotionProvider>
    </LazyMotion>
  );
}
