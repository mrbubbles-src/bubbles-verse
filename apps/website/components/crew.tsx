import type { Dictionary } from '@/i18n/dictionaries';

import Image from 'next/image';

import { SectionSky } from '@/components/sky';
import { LogbookSketch } from './logbook-sketch';

import '@/app/crew.css';

/** Place the four captions against the full, uncropped 3:2 illustration. */
export function Crew({ labels }: { labels: Dictionary['crew'] }) {
  return (
    <section
      id="the-crew"
      className="crew"
      aria-labelledby="crew-title"
      tabIndex={-1}>
      <SectionSky />
      <div className="crew-inner wrap">
        <div className="crew-copy">
          <h2 id="crew-title">
            {labels.heading}
            <LogbookSketch motif="mug" />
          </h2>
          <p>{labels.intro}</p>
          <p>{labels.setup}</p>
          <strong>{labels.quote}</strong>
        </div>
        <figure className="crew-photo">
          <Image
            src="/images/the-crew.webp"
            width={1536}
            height={1024}
            unoptimized
            alt={labels.portrait}
          />
          <figcaption>
            <span className="crew-lio">
              Lio <small>Codex</small>
            </span>
            <span className="crew-manuel">Manuel</span>
            <span className="crew-pip">
              Pip <small>Dot</small>
            </span>
            <span className="crew-mika">
              Mika <small>ChatGPT</small>
            </span>
            <svg
              viewBox="0 0 600 400"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
              focusable="false">
              <path d="M56 -19Q88 4 88 61m-9-10 9 10 9-11" />
              <path d="M296 -38Q270 -20 280 17m-10-9 10 9 7-12" />
              <path d="M555 -19Q507 8 514 59m-10-9 10 9 8-12" />
              <path d="M360 436Q320 427 308 356m-6 14 6-14 13 7" />
            </svg>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
