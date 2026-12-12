'use client';

import type { Mascot } from '@/data/mascots';
import type { Dictionary } from '@/i18n/dictionaries';

import { useLayoutEffect, useState } from 'react';

import Image from 'next/image';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';

import { SectionSky } from './sky';
import { useMovingUnderline } from './use-moving-underline';

import '@/app/mascots.css';

/** Displays ordered, published siblings and follows direct links even on the first visit. */
export function MascotFamily({
  items,
  labels,
}: {
  items: readonly Mascot[];
  labels: Dictionary['mascots'];
}) {
  const [selection, setSelection] = useState<string>();
  const selected = items.find(({ id }) => id === selection)?.id ?? items[0]?.id;
  const underline = useMovingUnderline(selected);

  useLayoutEffect(() => {
    const followLink = () => {
      const fragment = window.location.hash.slice(1);
      const target = items.find(({ id }) => id === fragment);
      if (target) setSelection(target.id);
    };
    followLink();
    window.addEventListener('hashchange', followLink);
    return () => window.removeEventListener('hashchange', followLink);
  }, [items]);

  if (!selected) return null;

  return (
    <section
      id="bubbles-verse"
      tabIndex={-1}
      className="mascots"
      aria-labelledby="mascots-title">
      <SectionSky />
      <div className="wrap">
        <div>
          <h2 id="mascots-title">{labels.heading}</h2>
          <p>{labels.intro}</p>
        </div>
        <Tabs
          value={selected}
          className="siblings"
          data-default={selection === undefined ? '' : undefined}
          onValueChange={(value) => {
            if (typeof value !== 'string') return;
            setSelection(value);
            if (window.location.hash !== `#${value}`) {
              window.history.replaceState(null, '', `#${value}`);
            }
          }}>
          <TabsList
            aria-label={labels.tabs}
            activateOnFocus
            variant="line"
            {...underline.groupProps}>
            {items.map(({ id, name, image }) => (
              <TabsTrigger
                id={id}
                key={id}
                value={id}
                {...underline.itemProps(id)}>
                <Image
                  src={image}
                  width={160}
                  height={132}
                  unoptimized
                  alt=""
                />
                {underline.label(id, name)}
              </TabsTrigger>
            ))}
          </TabsList>
          {items.map(({ id, line, story }) => (
            <TabsContent key={id} value={id}>
              <strong>{line}</strong>
              <p>{story}</p>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}
