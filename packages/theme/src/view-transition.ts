/**
 * Executes a callback inside the View Transition API when available.
 * Optionally pass pointer coordinates to seed transition origin CSS variables.
 */
export function startVt(
  cb: () => void,
  ev?: { clientX: number; clientY: number }
) {
  if (typeof document === 'undefined') return cb();

  // Reduced motion respektieren
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    return cb();

  // Koordinaten in % → CSS-Variablen, die dein circle-in nutzen
  if (ev) {
    const x = Math.round((ev.clientX / window.innerWidth) * 100);
    const y = Math.round((ev.clientY / window.innerHeight) * 100);
    const root = document.documentElement;
    root.style.setProperty('--vt-x', `${x}%`);
    root.style.setProperty('--vt-y', `${y}%`);
  }

  if (typeof document.startViewTransition === 'function') {
    document.startViewTransition(cb);
    return;
  }
  return cb();
}
