'use client';

import type { Mascot } from '@/data/mascots';
import type { Dictionary } from '@/i18n/dictionaries';

import { useLayoutEffect, useMemo, useState } from 'react';

import Image from 'next/image';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';

import { mascotAnchors } from '@/data/mascot-anchors';
import { SectionSky } from './sky';
import { useMovingUnderline } from './use-moving-underline';

import '@/app/mascots.css';

/** Keep the surrounding siblings in editorial order, with room for their names. */
function orbitPosition(index: number, active: number, total: number) {
  if (index === active) return { left: '50%', top: '50%' };
  const count = total - 1;
  const slot = index < active ? index : index - 1;
  const offset =
    count === 1
      ? 0
      : count === 2
        ? Math.PI
        : count % 2
          ? -Math.PI / 2
          : -Math.PI / count - Math.PI / 2;
  const angle = offset + (slot * 2 * Math.PI) / count;
  return {
    left: (50 + 38 * Math.cos(angle)).toFixed(3) + '%',
    top: (50 + (count > 4 ? 39 : 36) * Math.sin(angle)).toFixed(3) + '%',
  };
}

export function MascotFamily({
  items,
  labels,
}: {
  items: readonly Mascot[];
  labels: Dictionary['mascots'];
}) {
  const anchors = useMemo(() => mascotAnchors(items), [items]);
  const [selection, setSelection] = useState<string>();
  const active = Math.max(
    0,
    items.findIndex(({ id }) => id === selection)
  );
  const selected = items[active]?.id;
  const underline = useMovingUnderline(selected);

  useLayoutEffect(() => {
    const followLink = () => {
      const hash = window.location.hash;
      if (!hash) return;
      const target = items.find(
        ({ id }) => '#' + encodeURIComponent(anchors.get(id)!) === hash
      );
      // Old links in shared messages and bookmarks still use the publication ID.
      const legacy =
        target ??
        items.find(
          ({ id }) => '#' + id === hash && !document.getElementById(id)
        );
      if (!legacy) return;
      setSelection(legacy.id);
      if (!target) {
        window.history.replaceState(
          window.history.state,
          '',
          '#' + anchors.get(legacy.id)
        );
        document.getElementById('bubbles-verse')?.scrollIntoView?.();
      }
    };
    followLink();
    window.addEventListener('hashchange', followLink);
    return () => window.removeEventListener('hashchange', followLink);
  }, [items, anchors]);

  if (!selected) return null;
  const orbit =
    items.length <= 7 && items.every((item) => item.name.length <= 7);

  function selectStory(value: unknown) {
    if (typeof value !== 'string') return;
    const anchor = anchors.get(value);
    if (!anchor) return;
    setSelection(value);
    if (window.location.hash !== '#' + encodeURIComponent(anchor))
      window.history.replaceState(window.history.state, '', '#' + anchor);
  }

  return (
    <section
      id="bubbles-verse"
      tabIndex={-1}
      className="mascots"
      aria-labelledby="mascots-title">
      <SectionSky />
      <Tabs
        value={selected}
        className="siblings wrap"
        data-default={selection === undefined ? '' : undefined}
        onValueChange={selectStory}>
        <div className="family-intro">
          <h2 id="mascots-title">{labels.heading}</h2>
          <p>{labels.intro}</p>
        </div>
        <TabsList
          aria-label={labels.tabs}
          activateOnFocus
          data-orbit={orbit ? items.length : undefined}
          variant="line"
          {...underline.groupProps}>
          {items.map(({ id, name, image, alt }, index) => (
            <TabsTrigger
              id={anchors.get(id)}
              key={id}
              value={id}
              aria-label={name}
              onClick={id === selected ? () => selectStory(id) : undefined}
              style={
                orbit ? orbitPosition(index, active, items.length) : undefined
              }
              {...underline.itemProps(id)}>
              <Image
                src={image}
                width={176}
                height={160}
                unoptimized
                alt={alt?.trim() || name}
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
    </section>
  );
}
