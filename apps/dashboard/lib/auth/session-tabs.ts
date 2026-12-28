import { hasDashboardAuthSessionCookie } from './session-cookie';

// Share one endpoint per document so a sign-in never reloads its own tab.
let channel: BroadcastChannel | undefined;

function sessionChannel() {
  if (!window.BroadcastChannel) return;
  try {
    return (channel ??= new window.BroadcastChannel('dashboard:session'));
  } catch {
    // The browser may expose the API but block access to this storage partition.
    return undefined;
  }
}

/** No identity or credentials cross tabs. Recheck access on the server. */
export function notifySessionChange() {
  sessionChannel()?.postMessage('changed');
}

/** A missing cookie can discard a private view, never grant access to one. */
export function sessionEnded() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return false;
  let cookies: string;
  try {
    cookies = document.cookie;
  } catch {
    // Ask the server to check access if cookie visibility is restricted.
    return true;
  }
  const names = cookies
    .split(';')
    .map((cookie) => cookie.trim().split('=', 1)[0] ?? '');
  return !hasDashboardAuthSessionCookie(names, url);
}

/** Drop the whole in-memory router cache when another tab changes accounts. */
export function watchDashboardSession(reload: () => void) {
  const notifications = sessionChannel();
  function onFocus() {
    if (sessionEnded()) reload();
  }
  function onRestore(event: PageTransitionEvent) {
    // Frozen documents can miss a notification while in the back/forward cache.
    if (event.persisted) reload();
  }
  notifications?.addEventListener('message', reload);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onRestore);
  return () => {
    notifications?.removeEventListener('message', reload);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pageshow', onRestore);
  };
}
