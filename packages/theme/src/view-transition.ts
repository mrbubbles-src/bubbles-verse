/**
 * Executes a callback inside the View Transition API when available.
 * Optionally pass pointer coordinates to seed transition origin CSS variables.
 */
export function startVt(
  cb: () => void,
  ev?: { clientX: number; clientY: number }
) {
  if (
    typeof document === 'undefined' ||
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
    return cb();

  // Reach the farthest corner exactly once, including for a centred reveal.
  const { innerWidth: width, innerHeight: height } = window;
  const x = ev?.clientX ?? width / 2;
  const y = ev?.clientY ?? height / 2;
  const radius = Math.ceil(
    Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  );
  const { style } = document.documentElement;
  style.setProperty('--vt-x', `${x}px`);
  style.setProperty('--vt-y', `${y}px`);
  style.setProperty('--vt-radius', `${radius}px`);
  document.startViewTransition(cb);
}
