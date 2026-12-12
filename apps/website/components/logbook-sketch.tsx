'use client';

import { useSkyScene } from './sky-motion';
import { useScrolledPast } from './use-page-scroll';

import '@/app/sketches.css';

const cometInset = 96;

/** Small margin drawings for the logbook headings. They carry no link or label. */
export function LogbookSketch({
  motif,
}: {
  motif: 'comet' | 'route' | 'letter';
}) {
  // Tall screens can show the project heading before the reader leaves the greeting.
  const comet = motif === 'comet';
  const ready = useScrolledPast(comet ? cometInset : 0);
  const { ref, still } = useSkyScene<SVGSVGElement>({
    rootMargin: comet ? `0px 0px -${cometInset}px` : undefined,
  });
  return (
    <svg
      ref={ref}
      data-still={still || !ready}
      className={`sketch ${motif}`}
      viewBox={motif === 'route' ? '0 0 196 85' : '0 0 144 54'}
      aria-hidden
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      fill="none">
      {motif === 'comet' && (
        <>
          <path className="trail" strokeDasharray="2 6" d="M3 40Q49 48 94 23" />
          <path d="M39 47Q64 45 87 34M69 25L85 19" opacity=".65" />
          <path
            className="ink"
            d="M108 4Q109 19 124 19Q110 23 109 38Q105 23 93 23Q106 19 108 4Z"
          />
          <path d="M129 29v10m-5-5h10M58 10v8m-4-4h8" />
        </>
      )}
      {motif === 'route' && (
        <g data-constellation="aries">
          {/* 41 Arietis, Hamal, Sheratan and Mesarthim. */}
          <path
            className="trail"
            strokeDasharray="2 5"
            d="M17 17 130 29 166 53 174 72"
          />
          <circle cx="12" cy="16" r="4" />
          <circle cx="174" cy="72" r="3" />
          <path
            className="ink hamal"
            d="M130 12q1 15 14 17-13 1-14 17-1-16-14-17 13-2 14-17Z"
          />
          <path
            className="ink sheratan"
            d="M166 44q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z"
          />
          <path
            d="M44 47v9m-4.5-4.5h9M95 63v6m-3-3h6M180 13v10m-5-5h10"
            opacity=".65"
          />
        </g>
      )}
      {motif === 'letter' && (
        <>
          <path
            className="trail"
            strokeDasharray="2 5"
            d="M3 41C35 49 67 22 47 15S35 62 91 31"
          />
          <g className="plane">
            <path
              className="ink"
              d="M94 23 139 5 124 47 111 33 104 41 105 29Z"
            />
            <path d="M105 29 139 5 111 33" />
          </g>
        </>
      )}
    </svg>
  );
}
