import {
  notifySessionChange,
  sessionEnded,
  watchDashboardSession,
} from '@/lib/auth/session-tabs';

import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('can recheck access on focus when browser storage is blocked', async () => {
  vi.resetModules();
  const session = await import('@/lib/auth/session-tabs');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://fixture.supabase.co');
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      constructor() {
        throw new DOMException('Storage blocked', 'SecurityError');
      }
    }
  );
  vi.spyOn(document, 'cookie', 'get').mockImplementation(() => {
    throw new DOMException('Cookies blocked', 'SecurityError');
  });
  const reload = vi.fn();
  const stop = session.watchDashboardSession(reload);
  try {
    session.notifySessionChange();
    window.dispatchEvent(new Event('focus'));
    expect(reload).toHaveBeenCalledOnce();
  } finally {
    stop();
  }
});

it('drops cached pages on another tab’s session change, not on normal tab focus or a local sign-in', () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://fixture.supabase.co');
  const cookies = vi
    .spyOn(document, 'cookie', 'get')
    .mockReturnValue('locale=de; sb-fixture-auth-token.0=session');
  const peer = new EventTarget();
  const postMessage = vi.fn();
  const open = vi.fn(function () {
    return Object.assign(peer, { postMessage });
  });
  vi.stubGlobal('BroadcastChannel', open);
  const refresh = vi.fn();
  const stop = watchDashboardSession(refresh);
  try {
    notifySessionChange();
    expect(open).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith('changed');
    window.dispatchEvent(new Event('focus'));
    expect(refresh).not.toHaveBeenCalled();

    peer.dispatchEvent(new MessageEvent('message', { data: 'changed' }));
    expect(refresh).toHaveBeenCalledOnce();
    cookies.mockReturnValue(
      'locale=de; sb-fixture-auth-token-code-verifier=other'
    );
    expect(sessionEnded()).toBe(true);
    window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(2);
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true })
    );
    expect(refresh).toHaveBeenCalledTimes(3);
  } finally {
    stop();
  }
  window.dispatchEvent(new Event('focus'));
  peer.dispatchEvent(new MessageEvent('message', { data: 'changed' }));
  expect(refresh).toHaveBeenCalledTimes(3);
});
