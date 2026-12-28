'use client';

import type { Dictionary } from '@/i18n/dictionaries';
import type { CSSProperties } from 'react';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { Pause, Play } from 'lucide-react';

import { Aurora } from '@/components/career/aurora';
import { FlyingDragon } from '@/components/flying-dragon';
import { PassingPlanet } from '@/components/passing-planet';
import { useSkyScene } from '@/components/sky-motion';

import '@/app/sky.css';
import '@/app/day-sky.css';
import '@/app/night-sky.css';
import '@/app/rhine-bubbles.css';

type Star = readonly [
  x: number,
  y: number,
  period: number,
  phase: number,
  mobile?: readonly [x: number, y: number],
];

// The mobile portrait sits next to the greeting. Move the highlights into
// the open sky around both without remounting them on rotation.
const stars: Star[] = [
  [3, 38, 3.1, 0.6, [3, 35]],
  [7, 68, 4.7, 3.2, [6, 64]],
  [9, 17, 3.7, 1.4, [9, 24]],
  [14, 86, 2.9, 1.2, [13, 86]],
  [18, 54, 4.3, 0.5, [18, 30]],
  [24, 6, 2.8, 1.8, [24, 23]],
  [28, 79, 3.4, 0.8, [28, 77]],
  [35, 91, 4.2, 2.4, [36, 92]],
  [41, 5, 3.7, 1.3, [42, 26]],
  [47, 72, 2.7, 0.1, [47, 73]],
  [51, 35, 4.5, 2.7, [54, 36]],
  [55, 14, 3.1, 0.4, [55, 24]],
  [57, 57, 2.8, 1.6, [53, 63]],
  [65, 81, 3.3, 1.2, [65, 82]],
  [70, 8, 3.9, 2.2, [71, 74]],
  [77, 89, 3.6, 0.4, [77, 91]],
  [82, 30, 2.9, 1.3, [84, 79]],
  [87, 67, 4.4, 2.8, [97, 70]],
  [91, 22, 3.4, 0.1, [96, 24]],
  [94, 49, 3.8, 2, [96.8, 46]],
  [97, 81, 2.7, 1.8, [97, 87]],
];

// The mask reveals the outer highlights first, then the wider desktop gutters.
const marginStars: Star[] = [
  [2, 31, 3.6, 0.1],
  [78, 2, 4.9, 1.9],
  [3, 83, 3.9, 3.1],
  [97, 54, 3.4, 2.6],
  [32, 2, 4.2, 1.6],
  [98, 18, 4.5, 0.9],
  [5, 9, 3.2, 1.1],
  [94, 92, 4.6, 3.2],
  [1.5, 59, 5.2, 2.8],
  [98.5, 79, 3.8, 0.5],
  [12, 72, 4.3, 3.8],
  [91, 39, 3.7, 0.2],
  [55, 98, 4.8, 3.5],
  [84, 66, 3.3, 2.3],
  [18, 24, 4.1, 0.7],
];

/** Scatters small, individually phased highlights over the fixed star pattern. */
function Starlight({ margin = false }: { margin?: boolean }) {
  const highlights = margin ? marginStars : stars;
  return (
    <div className="starlight">
      {!margin && <div className="distant-stars" />}
      {highlights.map(([x, y, period, phase, mobile]) => (
        <span
          key={x}
          style={
            {
              '--star-inset': `${y}% auto auto ${x}%`,
              '--mobile-inset':
                mobile && `${mobile[1]}% auto auto ${mobile[0]}%`,
              animationDuration: `${(period * 1.18).toFixed(2)}s`,
              animationDelay: `-${phase}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

// The galaxy itself is centred on the responsive mascot orbit.
const nightScenes = {
  observatory: (
    <span className="observatory">
      <span className="meteor" />
      <span className="telescope" />
    </span>
  ),
  galaxy: <span className="stardust" />,
  lanterns: (
    <>
      <span className="sky-lantern" />
      <span className="sky-lantern" />
      <span className="sky-lantern" />
      <span className="sky-lantern" />
    </>
  ),
  aurora: (
    <>
      <Aurora />
      <span className="ridges" />
    </>
  ),
  rhine: <span className="first-light" />,
};

/** CSS selects the scene before hydration. Visitors only arrive after a
 * quiet interval in view, and only at night. */
export function SectionSky({ scene }: { scene: keyof typeof nightScenes }) {
  const { ref, daytime, still, visible, visit } = useSkyScene<HTMLDivElement>({
    rootMargin: '0px 0px -1px',
  });
  const [visitor, setVisitor] = useState<ReturnType<typeof visit>>();
  const hasVisited = useRef(false);

  useEffect(() => {
    if (daytime || still || visitor) return;
    const seconds = hasVisited.current
      ? 48 + Math.random() * 42
      : 5 + Math.random() * 7;
    const timer = window.setTimeout(() => setVisitor(visit()), seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [daytime, still, visitor, visit]);

  function finish() {
    hasVisited.current = true;
    setVisitor(undefined);
  }

  return (
    <div
      className="section-sky"
      ref={ref}
      data-still={still}
      data-offscreen={!visible || undefined}
      aria-hidden>
      <Starlight margin />
      <div className="night-scene">{nightScenes[scene]}</div>
      <div className="day-sky">
        <span className="cloud-bank" />
        <span className="high-cloud" />
        <span className="day-flight" />
      </div>
      {!daytime && visitor && (
        <div className="flight-path">
          {visitor === 'dragon' ? (
            <FlyingDragon onLand={finish} />
          ) : (
            <PassingPlanet visitor={visitor} onComplete={finish} />
          )}
        </div>
      )}
    </div>
  );
}

/** Adds ambient motion over Cologne. Leaving the intro suspends the sky without
 * changing the visitor's pause choice. CSS handles daylight and reduced motion.
 */
export function Sky({ labels }: { labels: Dictionary['sky'] }) {
  const { ref, paused, still, visible, toggle } = useSkyScene<HTMLDivElement>({
    initiallyVisible: true,
  });
  const [flying, setFlying] = useState(false);
  const label = paused ? labels.resume : labels.pause;

  return (
    <>
      <div
        ref={ref}
        className="city-sky"
        aria-hidden
        data-still={still}
        data-offscreen={!visible || undefined}>
        {/* The constellation belongs to the distant sky. Its transparent
            trigger stays outside the masked, decorative layers. */}
        <div className="draco" data-flying={flying} />
        <div className="night-sky">
          <Starlight />
          <div className="flight-path">
            <PassingPlanet onDragon={() => setFlying(true)} />
            {flying && <FlyingDragon onLand={() => setFlying(false)} />}
          </div>
        </div>
        <div className="morning-sky">
          <svg className="swifts" viewBox="0 0 124 64" fill="currentColor">
            <path d="M3 19Q15 16 24 24Q30 11 47 10Q29 15 25 30Q17 22 3 19Z" />
            <path d="M65 9Q73 8 79 14Q86 7 96 8Q86 10 79 18Q73 12 65 9Z" />
            <path d="M47 48Q57 44 66 51Q68 42 79 38Q69 45 67 55Q59 48 47 48Z" />
          </svg>
        </div>
        <div className="rhine-bubbles">
          <span />
          <span />
          <span />
        </div>
      </div>
      <Button
        className="summon-dragon"
        size="icon"
        variant="ghost"
        aria-label={labels.summon}
        aria-disabled={paused || flying}
        onClick={() => {
          if (!paused && !flying) setFlying(true);
        }}
      />
      <Button
        className="sky-control"
        size="icon"
        variant="ghost"
        aria-label={label}
        onClick={toggle}>
        {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
      </Button>
    </>
  );
}
