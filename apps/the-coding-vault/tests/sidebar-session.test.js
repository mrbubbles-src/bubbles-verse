import { setImmediate as settle } from 'node:timers/promises';

import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';

import {
  readSidebarUsername,
  subscribeToSidebarSession,
} from '../lib/sidebar-session';

const originalWindow = globalThis.window;
let request;
const cleanup = [];
beforeEach(() => {
  globalThis.window = new globalThis.EventTarget();
  request = spyOn(globalThis, 'fetch');
});
afterEach(() => {
  for (const unsubscribe of cleanup.splice(0)) unsubscribe();
  mock.restore();
  if (originalWindow) globalThis.window = originalWindow;
  else delete globalThis.window;
});

test('one session request serves both menus, expires on focus and is released on unmount', async () => {
  request
    .mockResolvedValueOnce(Response.json({ username: 'Reader' }))
    .mockResolvedValueOnce(Response.json(null));
  const first = mock();
  const second = mock();
  cleanup.push(
    subscribeToSidebarSession(first),
    subscribeToSidebarSession(second)
  );
  await settle();
  expect(request).toHaveBeenCalledTimes(1);
  expect(readSidebarUsername()).toBe('Reader');
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);
  globalThis.window.dispatchEvent(new globalThis.Event('focus'));
  await settle();
  expect(readSidebarUsername()).toBeNull();
  expect(first).toHaveBeenCalledTimes(2);
  expect(second).toHaveBeenCalledTimes(2);
});

test('ignores a stale response after history restoration and releases listeners', async () => {
  let finish;
  const late = new Promise((resolve) => {
    finish = resolve;
  });
  request
    .mockReturnValueOnce(late)
    .mockResolvedValueOnce(Response.json({ username: 'Current' }));
  const changed = mock();
  const unsubscribe = subscribeToSidebarSession(changed);
  cleanup.push(unsubscribe);
  globalThis.window.dispatchEvent(new globalThis.Event('pageshow'));
  await settle();
  expect(request.mock.calls[0][1].signal.aborted).toBe(true);
  finish(Response.json({ username: 'Old' }));
  await settle();
  expect(readSidebarUsername()).toBe('Current');
  expect(changed).toHaveBeenCalledTimes(1);
  unsubscribe();
  expect(readSidebarUsername()).toBeNull();
  globalThis.window.dispatchEvent(new globalThis.Event('focus'));
  expect(request).toHaveBeenCalledTimes(2);
});

test('failed or malformed session responses leave public navigation anonymous', async () => {
  request
    .mockResolvedValueOnce(Response.json({ username: 42 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockRejectedValueOnce(new Error('offline'));
  const changed = mock();
  cleanup.push(subscribeToSidebarSession(changed));
  await settle();
  for (let turn = 0; turn < 2; turn++) {
    globalThis.window.dispatchEvent(new globalThis.Event('focus'));
    await settle();
  }
  expect(changed).not.toHaveBeenCalled();
  expect(readSidebarUsername()).toBeNull();
});
