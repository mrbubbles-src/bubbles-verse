'use client';

import type { Dictionary } from '@/i18n/dictionaries';
import type { CSSProperties, ReactNode } from 'react';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { Marquee } from '@bubbles/ui/shadcn/marquee';
import { ScrollArea } from '@bubbles/ui/shadcn/scroll-area';
import { GalleryHorizontal, List, Pause, Play } from 'lucide-react';

import { useProjectScroll } from './use-project-scroll';

import '@/app/project-band.css';

interface ProjectBandProps {
  labels: Dictionary['projects'];
  count: number;
  standalone?: boolean;
  children: ReactNode;
  copies: ReactNode;
}

/** Shows three or more compact projects in a pausable loop or a static list. */
export function ProjectBand({
  labels,
  count,
  standalone = false,
  children,
  copies,
}: ProjectBandProps) {
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const duration = count * 17;
  const scrollArea = useProjectScroll(duration, paused || expanded);
  const titleId = standalone ? 'projects-title' : 'other-title';
  const playbackLabel = paused ? labels.resume : labels.pause;
  const listName = expanded
    ? labels.strip
    : labels.all.replace('{count}', String(count));
  const listLabel = expanded
    ? labels.showStrip
    : labels.showList.replace('{count}', String(count));

  return (
    <section className="project-band" aria-labelledby={titleId}>
      <div className="wrap flex items-center justify-between gap-2">
        {standalone ? (
          <h2 id="projects-title">{labels.heading}</h2>
        ) : (
          <h3 id="other-title">{labels.more}</h3>
        )}
        <div className="flex items-center gap-1">
          {!expanded && (
            <Button
              className="band-playback"
              size="icon-lg"
              variant="ghost"
              aria-label={playbackLabel}
              onClick={() => setPaused(!paused)}>
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
            </Button>
          )}
          <Button
            variant="ghost"
            aria-label={listLabel}
            aria-expanded={expanded}
            aria-controls="other-projects"
            onClick={() => setExpanded(!expanded)}>
            {expanded ? (
              <GalleryHorizontal aria-hidden data-icon="inline-start" />
            ) : (
              <List aria-hidden data-icon="inline-start" />
            )}
            <span>{listName}</span>
          </Button>
        </div>
      </div>
      {expanded ? (
        <div
          id="other-projects"
          className="wrap grid gap-x-12 gap-y-7 lg:grid-cols-2">
          {children}
        </div>
      ) : (
        <ScrollArea
          ref={scrollArea}
          className="project-scroll"
          orientation="horizontal"
          viewportProps={{ role: 'group', 'aria-labelledby': titleId }}>
          <Marquee
            id="other-projects"
            className="project-track"
            repeat={2}
            pauseOnHover
            copies={copies}
            data-paused={paused}
            style={
              {
                '--count': count,
                '--duration': `${duration}s`,
              } as CSSProperties
            }
            onMouseDown={(event) => {
              // A visible copy can open links without moving focus into the hidden group.
              if (
                event.target instanceof Element &&
                event.target.closest('[aria-hidden="true"] a')
              ) {
                event.preventDefault();
              }
            }}
            onFocus={(event) => {
              if (event.target.matches(':focus-visible')) {
                event.target.closest('article')?.scrollIntoView?.({
                  block: 'nearest',
                  inline: 'nearest',
                  behavior: 'instant',
                });
              }
            }}>
            {children}
          </Marquee>
        </ScrollArea>
      )}
    </section>
  );
}
