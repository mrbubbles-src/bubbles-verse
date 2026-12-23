'use client';

import type { ReactNode } from 'react';

import { LazyMotion } from 'motion/react';

/** The moving underline needs layout projection in addition to the chevron's SVG animation. */
async function loadInteractions() {
  const { domMax } = await import('motion/react');
  return domMax;
}

/** Share one lazy feature set across header, mascot tabs and career disclosures. */
export function InteractionMotion({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadInteractions} strict>
      {children}
    </LazyMotion>
  );
}
