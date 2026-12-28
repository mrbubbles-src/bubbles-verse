import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import Earth from '../src/assets/earth.svg';
import { LanguageSwitch } from '../src/components/language';
import { LanguageProvider } from '../src/components/language-provider';

const push = vi.hoisted(() => vi.fn());
const prefetch = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  usePathname: () => '/de/posts/topic',
  useRouter: () => ({ push, prefetch }),
}));

afterEach(() => {
  window.history.replaceState(null, '', '/');
  push.mockClear();
  prefetch.mockClear();
  vi.unstubAllGlobals();
});

it('warms only the translated shell on intent and respects invalidation and filter changes', () => {
  render(
    <LanguageProvider language="de">
      <LanguageSwitch query={{ page: '3' }} />
    </LanguageProvider>
  );
  const link = screen.getByRole('link');
  expect(prefetch).not.toHaveBeenCalled();
  window.history.replaceState(
    null,
    '',
    '/de/posts/topic?tag=one&tag=two&page=1#heading'
  );
  fireEvent.pointerEnter(link);
  fireEvent.focus(link);
  expect(prefetch).toHaveBeenCalledExactlyOnceWith(
    '/en/posts/topic?tag=one&tag=two&page=3',
    { kind: 'shell', onInvalidate: expect.any(Function) }
  );
  prefetch.mock.calls[0]![1].onInvalidate();
  fireEvent.pointerEnter(link);
  expect(prefetch).toHaveBeenCalledTimes(2);
  window.history.replaceState(null, '', '/de/posts/topic?tag=new');
  fireEvent.focus(link);
  expect(prefetch).toHaveBeenLastCalledWith(
    '/en/posts/topic?tag=new&page=3',
    expect.objectContaining({ kind: 'shell' })
  );
  expect(push).not.toHaveBeenCalled();
});

it('turns the page in the same document with current filters, overrides and fragment', () => {
  render(
    <LanguageProvider language="de">
      <LanguageSwitch query={{ page: '3' }} />
    </LanguageProvider>
  );
  const link = screen.getByRole('link', { name: 'Switch to English' });
  window.history.replaceState(
    null,
    '',
    '/de/posts/topic?tag=one&tag=two&page=1#heading'
  );
  expect(fireEvent.click(link)).toBe(false);
  expect(push).toHaveBeenCalledExactlyOnceWith(
    '/en/posts/topic?tag=one&tag=two&page=3#heading',
    {
      scroll: false,
      transitionTypes: ['language'],
    }
  );
});

it('uses the same router without a page turn for reduced motion', () => {
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media === '(prefers-reduced-motion: reduce)',
  }));
  render(<LanguageSwitch />);
  const link = screen.getByRole('link', { name: 'Auf Deutsch wechseln' });
  expect(fireEvent.click(link)).toBe(false);
  expect(push).toHaveBeenCalledExactlyOnceWith('/de/posts/topic', {
    scroll: false,
    transitionTypes: [],
  });
});

it('respects cancelled navigation without losing the updated destination', () => {
  render(<LanguageSwitch />);
  const link = screen.getByRole('link');
  window.history.replaceState(null, '', '/en/posts/topic#snippet');
  link.addEventListener('click', (event) => event.preventDefault(), {
    once: true,
  });
  fireEvent.click(link);
  expect(link).toHaveAttribute(
    'href',
    new URL('/de/posts/topic#snippet', location.origin).href
  );
  expect(push).not.toHaveBeenCalled();
});

it.each([
  { metaKey: true },
  { ctrlKey: true },
  { shiftKey: true },
  { altKey: true },
  { button: 1 },
])('leaves modified clicks to the browser (%o)', (modifiers) => {
  render(<LanguageSwitch />);
  const link = screen.getByRole('link');
  window.history.replaceState(null, '', '/en/posts/topic?filter=all#section');
  // Record before blocking jsdom's unsupported navigation at the document.
  const native = vi.fn();
  document.addEventListener(
    'click',
    (event) => {
      native(event.defaultPrevented);
      event.preventDefault();
    },
    { once: true }
  );
  fireEvent.click(link, modifiers);
  expect(native).toHaveBeenCalledWith(false);
  expect(push).not.toHaveBeenCalled();
  expect(link).toHaveAttribute(
    'href',
    new URL('/de/posts/topic?filter=all#section', location.origin).href
  );
});

it.each([
  ['en', 'de', 'Auf Deutsch wechseln'],
  ['de', 'en', 'Switch to English'],
] as const)(
  'shows the shared Earth icon and the target route from %s',
  (from, to, label) => {
    render(
      <LanguageProvider language={from}>
        <LanguageSwitch query={{ page: '2' }} />
      </LanguageProvider>
    );
    const link = screen.getByRole('link', { name: label });
    expect(link).toHaveAttribute('href', '/' + to + '/posts/topic?page=2');
    expect(link).toHaveAttribute('hreflang', to);
    expect(link).toHaveTextContent(to.toUpperCase());
    expect(within(link).getByAltText('')).toHaveAttribute(
      'src',
      typeof Earth === 'string' ? Earth : Earth.src
    );
  }
);
