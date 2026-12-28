'use client';

import { useEffect, useRef } from 'react';

import { useSkyScene } from '@/components/sky-motion';

/** Reuse one feathered shaft of light for every fold of the curtain. */
function makeRay() {
  const ray = document.createElement('canvas');
  ray.width = 24;
  ray.height = 256;
  const brush = ray.getContext('2d');
  if (!brush) return null;

  const veil = brush.createLinearGradient(0, 0, 0, ray.height);
  veil.addColorStop(0, '#7865e900');
  veil.addColorStop(0.32, '#9273fe52');
  veil.addColorStop(0.56, '#5a9dfb8a');
  veil.addColorStop(0.77, '#48d8f6cd');
  veil.addColorStop(0.88, '#52fbcb');
  veil.addColorStop(0.91, '#85fff0d9');
  veil.addColorStop(0.94, '#64edf043');
  veil.addColorStop(1, '#52dcec00');
  brush.fillStyle = veil;
  brush.fillRect(0, 0, ray.width, ray.height);

  const feather = brush.createLinearGradient(0, 0, ray.width, 0);
  feather.addColorStop(0, 'transparent');
  feather.addColorStop(0.25, '#0006');
  feather.addColorStop(0.5, 'black');
  feather.addColorStop(0.75, '#0006');
  feather.addColorStop(1, 'transparent');
  brush.globalCompositeOperation = 'destination-in';
  brush.fillStyle = feather;
  brush.fillRect(0, 0, ray.width, ray.height);
  return ray;
}

function drawCurtain(
  context: CanvasRenderingContext2D,
  ray: HTMLCanvasElement,
  seconds: number
) {
  context.resetTransform();
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  const lean = 0.16;
  context.transform(1, 0, -lean, 1, 0, 0);

  // Follow the arc over the mountains. Opposing waves bunch the rays together
  // in the folds, so the brightest streaks move independently of the horizon.
  for (let u = -80; u < 960; u += 3) {
    const arc = Math.exp(-(((u - 310) / 255) ** 2));
    const fold =
      u * 0.022 -
      seconds * 0.28 +
      0.96 * Math.sin(u * 0.011 + seconds * 0.105) +
      2.85;
    const ripple = u * 0.051 + seconds * 0.33 + 0.95 * Math.sin(fold);
    const x = u + 34 * Math.sin(fold) + 8 * Math.sin(ripple);
    const y = 180 + arc * 146 + 25 * Math.cos(fold) + 9 * Math.cos(ripple);
    const height =
      300 +
      40 * Math.sin(0.025 * u - 0.14 * seconds) +
      24 * Math.cos(0.09 * u + 0.23 * seconds);
    context.globalAlpha =
      0.22 +
      0.065 * Math.sin(0.066 * u - seconds * 0.63) +
      0.055 * Math.sin(0.21 * u + seconds * 0.38) +
      0.025 * Math.sin(0.29 * u + seconds * 0.5);
    // Keep the mint edge at (x, y) as the upper part of the ray leans away.
    context.drawImage(ray, x + lean * y - 11, y - 0.9 * height, 22, height);
  }
}

/** Keep the last frame when paused and the static illustration until first paint. */
export function Aurora() {
  const { ref, daytime, still } = useSkyScene<HTMLCanvasElement>();
  const elapsed = useRef(0);

  useEffect(() => {
    const canvas = ref.current;
    if (
      !canvas ||
      daytime ||
      still ||
      typeof CanvasRenderingContext2D === 'undefined'
    )
      return;
    const context = canvas.getContext('2d');
    const ray = makeRay();
    if (!context || !ray) return;

    drawCurtain(context, ray, elapsed.current);
    canvas.dataset.painted = '';
    let previous = performance.now();
    let frame: number;
    const animate = (now: number) => {
      const delta = now - previous;
      // About 30 fps, even on high refresh rate screens.
      if (delta >= 32) {
        previous = now;
        elapsed.current += Math.min(delta, 64) / 1000;
        drawCurtain(context, ray, elapsed.current);
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [daytime, ref, still]);

  return <canvas className="aurora" ref={ref} width={960} height={520} />;
}
