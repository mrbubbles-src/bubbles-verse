'use client';

// The public Vault is statically rendered. Only its mounted user menus need session data.
const listeners = new Set<() => void>();
let username: string | null = null;
let pending: AbortController | null = null;

/** Refresh after returning from another tab, ignoring responses from a previous focus or mount. */
async function refresh() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  let next: string | null = null;
  try {
    const response = await fetch('/api/auth/user', {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (response.ok) {
      const session: unknown = await response.json();
      if (
        session &&
        typeof session === 'object' &&
        'username' in session &&
        typeof session.username === 'string'
      ) {
        next = session.username.trim() || null;
      }
    }
  } catch {
    // The public menu stays usable even if no account can be resolved.
  }
  if (controller.signal.aborted) return;
  pending = null;
  if (next === username) return;
  username = next;
  for (const listener of listeners) listener();
}

/** Return the last confirmed username for a mounted client menu. */
export function readSidebarUsername() {
  return username;
}

/** Start a shared focus listener on first subscribe and release all session state on last unsubscribe. */
export function subscribeToSidebarSession(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    void refresh();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener('focus', refresh);
    window.removeEventListener('pageshow', refresh);
    pending?.abort();
    pending = null;
    username = null;
  };
}
