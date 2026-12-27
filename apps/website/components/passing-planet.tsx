import type { CSSProperties } from 'react';

import { useEffect, useState } from 'react';

import '@/app/planets.css';

// The disk is one local em. Compress the differences in size and distance so
// even the smaller moons are legible above the skyline on a phone.
interface Moon {
  name: string;
  radius: number;
  size: number;
  period: number;
  phase: number;
  color: string;
}

interface Planet {
  name: string;
  scale: number;
  tilt: number;
  moons: Moon[];
}

const saturn: Planet = {
  name: 'saturn',
  scale: 0.88,
  tilt: -23,
  moons: [
    {
      name: 'rhea',
      radius: 1.03,
      size: 0.068,
      period: 7,
      phase: 0.55,
      color: '#e0dcff',
    },
    {
      name: 'titan',
      radius: 1.27,
      size: 0.125,
      period: 11,
      phase: 0.06,
      color: '#ffbd80',
    },
  ],
};

const planets: Planet[] = [
  saturn,
  { name: 'mercury', scale: 0.45, tilt: 0, moons: [] },
  { name: 'venus', scale: 0.65, tilt: 0, moons: [] },
  { name: 'moon', scale: 0.72, tilt: 0, moons: [] },
  {
    name: 'mars',
    scale: 0.53,
    tilt: 21,
    moons: [
      {
        name: 'phobos',
        radius: 0.72,
        size: 0.13,
        period: 4.8,
        phase: 0.41,
        color: '#e3b39f',
      },
      {
        name: 'deimos',
        radius: 1.05,
        size: 0.09,
        period: 9,
        phase: 0.93,
        color: '#e7cabb',
      },
    ],
  },
  {
    name: 'jupiter',
    scale: 1,
    tilt: 6,
    moons: [
      {
        name: 'io',
        radius: 0.68,
        size: 0.09,
        period: 5.2,
        phase: 0.3,
        color: '#ffd36e',
      },
      {
        name: 'europa',
        radius: 0.84,
        size: 0.075,
        period: 7.4,
        phase: 0.62,
        color: '#ffe2c9',
      },
      {
        name: 'ganymede',
        radius: 1.04,
        size: 0.125,
        period: 10,
        phase: 0.98,
        color: '#d3b9ab',
      },
      {
        name: 'callisto',
        radius: 1.28,
        size: 0.11,
        period: 13,
        phase: 0.45,
        color: '#aea4c6',
      },
    ],
  },
  {
    name: 'uranus',
    scale: 0.8,
    tilt: 78,
    moons: [
      {
        name: 'titania',
        radius: 0.84,
        size: 0.105,
        period: 7.2,
        phase: 0.44,
        color: '#f6deef',
      },
      {
        name: 'oberon',
        radius: 1.06,
        size: 0.1,
        period: 10,
        phase: 0.07,
        color: '#b5c5ec',
      },
    ],
  },
  {
    name: 'neptune',
    scale: 0.77,
    tilt: -28,
    moons: [
      {
        name: 'triton',
        radius: 0.93,
        size: 0.16,
        period: 8,
        phase: 0.46,
        color: '#ffcfcf',
      },
    ],
  },
];

export interface Flyby {
  planet: Planet;
  remaining: Planet[];
  direction: 'normal' | 'reverse';
  duration: number;
  delay: number;
  left: number;
  right: number;
  horizon: number;
}

/** Draws from the unseen planets, excluding the last visitor at a round boundary. */
function nextPass(previous?: Flyby): Flyby {
  const round = previous?.remaining.length ? previous.remaining : planets;
  const choices = round.filter((world) => world !== previous?.planet);
  const planet = choices[Math.floor(Math.random() * choices.length)]!;
  return {
    planet,
    remaining: round.filter((world) => world !== planet),
    direction: Math.random() < 0.5 ? 'normal' : 'reverse',
    duration: 22 + Math.random() * 11,
    delay: previous ? 0.5 + Math.random() * 1.5 : 0,
    left: Math.random(),
    right: Math.random(),
    horizon: 0.46 + Math.random() * 0.11,
  };
}

/** Share a shuffled round below the skyline, even across section boundaries. */
export function createVisitorSequence() {
  let last: Flyby | undefined;
  let crossings = 0;
  return (): Flyby | 'dragon' => {
    if (crossings >= 3 && Math.random() < 0.12) {
      crossings = 0;
      return 'dragon';
    }
    crossings++;
    last = nextPass(last);
    return { ...last, delay: 0 };
  };
}

/** Draws the first visitor after hydration, then waits for each complete crossing. */
export function PassingPlanet({
  onComplete,
  onDragon,
  visitor,
}: {
  visitor?: Flyby;
  /** A distant visitor leaves the section after one crossing. */
  onComplete?: () => void;
  /** Invite the dragon halfway through a full round in the hero. */
  onDragon?: () => void;
} = {}) {
  const [pass, setPass] = useState<Flyby | null>(visitor ?? null);

  useEffect(() => {
    if (visitor) return;
    const frame = requestAnimationFrame(() => setPass(nextPass()));
    return () => cancelAnimationFrame(frame);
  }, [visitor]);

  if (!pass) return null;
  const { planet } = pass;
  const flight = {
    '--scale': planet.scale,
    '--tilt': `${planet.tilt}deg`,
    '--duration': `${pass.duration}s`,
    '--delay': `${pass.delay}s`,
    '--left': pass.left,
    '--right': pass.right,
    '--horizon': pass.horizon,
    animationDirection: pass.direction,
  } satisfies CSSProperties & Record<`--${string}`, string | number>;

  return (
    <div
      className="planet"
      key={planet.name}
      data-world={planet.name}
      data-first={pass.delay === 0}
      style={flight}
      onAnimationEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.animationName === 'crossing'
        ) {
          if (onComplete) {
            onComplete();
            return;
          }
          if (pass.remaining.length === Math.floor(planets.length / 2))
            onDragon?.();
          setPass(nextPass(pass));
        }
      }}>
      <div
        className="globe"
        style={{ backgroundImage: `url(/images/sky/${planet.name}.svg)` }}
      />
      {planet.moons.map((moon) => {
        const orbit = {
          '--radius': `${moon.radius}em`,
          '--size': `${moon.size}em`,
          '--period': `${moon.period}s`,
          '--phase': moon.phase,
          color: moon.color,
        };
        return (
          <span
            key={moon.name}
            className="orbit"
            data-moon={moon.name}
            style={orbit}
          />
        );
      })}
    </div>
  );
}
