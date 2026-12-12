import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';
import { useIsMobile } from '@bubbles/ui/hooks/use-mobile';
import { act, render, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Surface both server snapshots in one piece of markup for the hydration test. */
function Probe() {
  const hydrated = useHydrated();
  const mobile = useIsMobile();
  return <p>{hydrated ? (mobile ? 'mobile' : 'desktop') : 'waiting'}</p>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('browser snapshots', () => {
  it('starts on neutral markup and reads the real query only on the client', () => {
    vi.stubGlobal('matchMedia', () =>
      Object.assign(new EventTarget(), { matches: true })
    );
    const html = renderToString(<Probe />);
    expect(html).toContain('waiting');
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const screen = render(<Probe />, { container, hydrate: true });
    expect(screen.getByText('mobile')).toBeInTheDocument();
  });
  it('switches subscriptions when the breakpoint changes and detaches on cleanup', () => {
    const query = Object.assign(new EventTarget(), { matches: false });
    const next = Object.assign(new EventTarget(), { matches: false });
    const removed = vi.spyOn(query, 'removeEventListener');
    const detached = vi.spyOn(next, 'removeEventListener');
    vi.stubGlobal('matchMedia', (media: string) =>
      media === '(max-width: 767px)' ? query : next
    );
    const { result, rerender, unmount } = renderHook(
      (width: number) => useIsMobile(width),
      { initialProps: 768 }
    );
    expect(result.current).toBe(false);
    act(() => {
      query.matches = true;
      query.dispatchEvent(new Event('change'));
    });
    expect(result.current).toBe(true);
    rerender(560);
    expect(result.current).toBe(false);
    expect(removed).toHaveBeenCalledWith('change', expect.any(Function));
    unmount();
    expect(detached).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
