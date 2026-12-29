import { createElement } from 'react';

import * as menu from '@bubbles/ui/shadcn/dropdown-menu';
import { afterEach, expect, mock, spyOn, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { toast } from 'sonner';

import { LogoutButton } from '../components/ui/user-logout';

let onLogout;
const error = mock();
const replace = mock();

const previousWindow = globalThis.window;

afterEach(() => {
  mock.restore();
  error.mockClear();
  replace.mockClear();
  if (previousWindow) globalThis.window = previousWindow;
  else delete globalThis.window;
});

/** Capture the shared menu's action without opening a session or reaching the network. */
function mountLogout() {
  spyOn(menu, 'DropdownMenuItem').mockImplementation(
    ({ onClick, children }) => {
      onLogout = onClick;
      return children;
    }
  );
  spyOn(toast, 'error').mockImplementation(error);
  globalThis.window = { location: { replace } };
  expect(renderToStaticMarkup(createElement(LogoutButton))).toBe('Abmelden');
  return spyOn(globalThis, 'fetch');
}

test('posts the logout before starting a fresh page', async () => {
  const request = mountLogout().mockResolvedValue(
    new Response(null, { status: 200 })
  );
  await onLogout();
  expect(request).toHaveBeenCalledWith('/api/auth/logout', {
    method: 'POST',
    redirect: 'error',
  });
  expect(replace).toHaveBeenCalledWith('/de');
  expect(error).not.toHaveBeenCalled();
});

test('keeps the user on the current page if logout fails', async () => {
  mountLogout()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockRejectedValueOnce(new Error('offline'));
  await onLogout();
  await onLogout();
  expect(replace).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(2);
});
