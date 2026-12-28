'use client';

import type { Mascot } from '@/data/mascots';
import type { Dictionary } from '@/i18n/dictionaries';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';

import Image from 'next/image';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { mascotAnchors } from '@/data/mascot-anchors';
import { SectionSky } from './sky';
import { useSkyScene } from './sky-motion';
import { useMovingUnderline } from './use-moving-underline';

import '@/app/mascots.css';

const orbitCapacity = 5;

type Ring = { order: number[]; slot: number };

/** Keep all visible tabs mounted when the reader picks a different speaker.
 * A deep link into the queue takes the last visible place. */
function orbitOrder(length: number, active: number, ring?: Ring) {
  const order =
    ring?.order.length === length
      ? [...ring.order]
      : Array.from({ length }, (_, i) => i);
  const position = order.indexOf(active);
  const last = orbitCapacity - 1;
  if (position > last) [order[last], order[position]] = [active, order[last]!];
  return order;
}

/** Replace one neighbour. Reversing the direction undoes that exact step. */
function turnRing(
  length: number,
  active: number,
  previous: Ring | undefined,
  direction: 1 | -1
): Ring {
  const order = orbitOrder(length, active, previous);
  const outer = order
    .slice(0, orbitCapacity)
    .filter((index) => index !== active);
  const next = previous?.slot ?? 0;
  const slot =
    direction === 1 ? next : (next + outer.length - 1) % outer.length;
  const index = order.indexOf(outer[slot]!);
  const outgoing = order[index]!;
  if (direction === 1) {
    order[index] = order.splice(orbitCapacity, 1)[0]!;
    order.push(outgoing);
  } else {
    order[index] = order.pop()!;
    order.splice(orbitCapacity, 0, outgoing);
  }
  return { order, slot: direction === 1 ? (slot + 1) % outer.length : slot };
}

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
    top: (50 + 36 * Math.sin(angle)).toFixed(3) + '%',
    '--swing-x': (-6.2 * Math.sin(angle)).toFixed(3) + 'cqi',
    '--swing-y': (5.3 * Math.cos(angle)).toFixed(3) + 'cqi',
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
  const [ring, setRing] = useState<Ring>();
  const more = items.length > orbitCapacity;
  const underline = useMovingUnderline(selected);
  const { ref, still } = useSkyScene<HTMLDivElement>();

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
      const position = items.indexOf(legacy);
      setRing((current) => ({
        order: orbitOrder(items.length, position, current),
        slot: 0,
      }));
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

  useEffect(() => {
    if (still || !more) return;
    const timer = window.setInterval(() => {
      const stage = ref.current;
      if (
        !stage ||
        stage.querySelector(':focus-visible, :active') ||
        (window.matchMedia?.('(hover: hover)').matches &&
          stage.matches(':hover'))
      )
        return;
      setRing((current) => turnRing(items.length, active, current, 1));
    }, 8500);
    return () => window.clearInterval(timer);
  }, [active, items.length, more, ref, still, ring]);

  if (!selected) return null;
  const order = orbitOrder(items.length, active, ring);
  const group = order.slice(0, orbitCapacity).map((index) => items[index]!);
  const center = order.indexOf(active);
  function turn(direction: 1 | -1) {
    setRing((current) => turnRing(items.length, active, current, direction));
  }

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
      <SectionSky scene="galaxy" />
      <Tabs
        value={selected}
        className="siblings wrap"
        data-default={selection === undefined ? '' : undefined}
        onValueChange={selectStory}>
        <div className="family-intro">
          <h2 id="mascots-title">{labels.heading}</h2>
          <p>{labels.intro}</p>
        </div>
        <div className="orbit-stage" ref={ref} data-still={still}>
          {/* Fragments outside the current group must still have a scroll target before hydration. */}
          {order.slice(orbitCapacity).map((index) => (
            <span
              key={index}
              id={anchors.get(items[index]!.id)}
              className="orbit-anchor"
              aria-hidden
            />
          ))}
          <TabsList
            aria-label={labels.tabs}
            activateOnFocus
            data-orbit={group.length}
            variant="line"
            {...underline.groupProps}>
            {group.length > 1 && <span className="orbit-spark" aria-hidden />}
            {group.map(({ id, name, image, alt }, index) => (
              <TabsTrigger
                id={anchors.get(id)}
                key={id}
                value={id}
                aria-label={name}
                title={name}
                onClick={id === selected ? () => selectStory(id) : undefined}
                style={orbitPosition(index, center, group.length)}
                {...underline.itemProps(id)}>
                <Image
                  src={image}
                  width={176}
                  height={160}
                  style={{ animationDelay: `-${index * 2.4 + 0.6}s` }}
                  unoptimized
                  alt={alt?.trim() || name}
                />
                {underline.label(
                  id,
                  <span className="orbit-name">{name}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          {more && (
            <div className="orbit-browse">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={labels.previous}
                onClick={() => turn(-1)}>
                <ChevronLeft aria-hidden />
              </Button>
              <span className="sr-only">
                {labels.discover.replace('{count}', String(items.length))}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={labels.next}
                onClick={() => turn(1)}>
                <ChevronRight aria-hidden />
              </Button>
            </div>
          )}
        </div>
        <div className="story-stack">
          {items.map(({ id, name, image, line, story }) => (
            <TabsContent keepMounted key={id} value={id}>
              <div className="story-speaker">
                <Image src={image} alt="" width={80} height={80} unoptimized />
                <div>
                  <h3>{name}</h3>
                  <strong>{line}</strong>
                </div>
              </div>
              <p>{story}</p>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </section>
  );
}
