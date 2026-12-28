import type { ProjectRecord } from '@/lib/website-projects/contract';
import type { SectionRecord } from '@/lib/website-sections/contract';

import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectWorkspace } from '@/components/website-projects/workspace';
import { SectionWorkspace } from '@/components/website-sections/workspace';

vi.mock('next/image', () => ({ default: () => null }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock(import('next/navigation'), async (original) => ({
  ...(await original()),
  useRouter: vi.fn().mockReturnValue({ refresh }),
}));
beforeEach(() => {
  refresh.mockClear();
});
const fetcher = vi.fn();
beforeEach(() => vi.stubGlobal('fetch', fetcher.mockReset()));
afterEach(() => vi.unstubAllGlobals());

const props = {
  stage: 'development',
  sources: [],
  website: 'http://website.mrbubbles.test:3000',
} as const;
const button = (name: string) => screen.getByRole('button', { name });
const copy = { shortDescription: 'Kurz', featuredDescription: 'Lang' };
function project(id: string, pin: number | null): ProjectRecord {
  return {
    id,
    revision: 2,
    publishedRevision: 1,
    publishedPin: pin,
    publishedOrder: 10,
    publishedLabel: { de: id, en: id },
    draft: {
      title: 'Entwurf ' + id,
      order: 10,
      pin: pin ?? undefined,
      copy: { de: copy, en: copy },
      alt: { de: '', en: '' },
    },
  };
}
const foo = project('foo', 2);
const bar = project('bar', 3);
const others = project('other', null);
const unpublished = {
  ...project('secret', null),
  publishedRevision: null,
  publishedLabel: null,
  publishedOrder: null,
};
const mascot = (name: string, live: number, order: number): SectionRecord => ({
  id: name,
  revision: 4,
  publishedRevision: 3,
  publishedOrder: live,
  draft: {
    kind: 'mascot',
    name,
    order,
    copy: { de: { line: 'Hallo', story: '' }, en: { line: 'Hi', story: '' } },
  },
});

describe('arrangement mode', () => {
  it('moves the grabbed row with the pointer and rejects a drop outside the groups', async () => {
    const user = userEvent.setup();
    render(<ProjectWorkspace {...props} initial={[foo, bar, others]} />);
    await user.click(button('Anordnen'));
    const list = screen.getByRole('list', { name: 'Angepinnt' });
    const rows = within(list).getAllByRole('listitem');
    const first = rows[0]!;
    list.closest('[data-order-group]')!.parentElement!.getBoundingClientRect =
      () => new DOMRect(0, 0, 320, 350);
    list.style.rowGap = '8px';
    list.getBoundingClientRect = () => new DOMRect(0, 0, 320, 136);
    rows.forEach((row, index) => {
      Object.defineProperties(row, {
        offsetTop: { value: index * 72 },
        offsetHeight: { value: 64 },
      });
      row.getBoundingClientRect = () => new DOMRect(0, index * 72, 320, 64);
    });
    first.setPointerCapture = vi.fn();
    first.hasPointerCapture = () => true;
    first.releasePointerCapture = vi.fn();
    const point = {
      pointerId: 6,
      isPrimary: true,
      pointerType: 'touch',
      clientX: 40,
      clientY: 100,
    };
    const drag = () => {
      fireEvent.pointerDown(button('foo verschieben'), {
        ...point,
        clientX: 20,
        clientY: 28,
        button: 0,
      });
      fireEvent.pointerMove(first, point);
    };
    drag();
    expect(first.style.translate).toBe('20px 72px');
    expect(first).toHaveTextContent('2foo');
    expect(rows[1]).toHaveTextContent('1bar');
    await user.keyboard('{Escape}');
    expect(first.style.translate).toBe('');
    expect(first).toHaveTextContent('1foo');
    drag();
    fireEvent.pointerUp(first, { ...point, clientY: 200 });
    expect(button('Reihenfolge veröffentlichen')).toBeDisabled();
    drag();
    fireEvent.pointerUp(first, point);
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('1bar');
    expect(button('Reihenfolge veröffentlichen')).toBeEnabled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('swaps a project with an occupied pin, including a full group, without exposing drafts', async () => {
    const user = userEvent.setup();
    const records = [
      project('alpha', 1),
      foo,
      bar,
      project('beta', 4),
      others,
      unpublished,
    ];
    render(<ProjectWorkspace {...props} initial={records} />);
    await user.click(button('Anordnen'));
    const pinned = screen.getByRole('list', { name: 'Angepinnt' });
    const rest = screen.getByRole('list', { name: 'Weitere Projekte' });
    await user.click(button('Gruppe wechseln für other'));
    expect(
      screen.queryByRole('menuitem', { name: 'Anpinnen' })
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: 'foo' }));
    expect(within(pinned).getAllByRole('listitem')[1]).toHaveTextContent(
      '2other'
    );
    expect(within(rest).getByRole('listitem')).toHaveTextContent('1foo');
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(new Response(null, { status: 409 }));
    await user.click(button('Reihenfolge veröffentlichen'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'inzwischen geändert'
    );
    const version = (id: string) => ({ id, revision: 2 });
    expect(JSON.parse(fetcher.mock.calls[0]![1].body)).toEqual({
      section: 'projects',
      pinned: ['alpha', 'other', 'bar', 'beta'].map(version),
      entries: [version('foo')],
    });
    await user.click(button('Gruppe wechseln für other'));
    await user.click(await screen.findByRole('menuitem', { name: 'foo' }));
    expect(button('Reihenfolge veröffentlichen')).toBeDisabled();
  });
  it('pins or unpins one published project when the other list is empty', async () => {
    const user = userEvent.setup();
    render(<ProjectWorkspace {...props} initial={[others, unpublished]} />);
    await user.click(button('Anordnen'));
    await user.click(button('Gruppe wechseln für other'));
    await user.click(await screen.findByRole('menuitem', { name: 'Anpinnen' }));
    expect(
      within(screen.getByRole('list', { name: 'Angepinnt' })).getByRole(
        'listitem'
      )
    ).toHaveTextContent('1other');
    expect(button('Reihenfolge veröffentlichen')).toBeEnabled();
    await user.click(button('Gruppe wechseln für other'));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Zu weiteren Projekten' })
    );
    expect(button('Reihenfolge veröffentlichen')).toBeDisabled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('publishes the pinned order once, without private rows or copy, and uses the returned pin numbers', async () => {
    const user = userEvent.setup();
    render(
      <ProjectWorkspace {...props} initial={[bar, unpublished, others, foo]} />
    );
    await user.click(button('Anordnen'));
    expect(screen.queryByText(/Entwurf |secret/)).not.toBeInTheDocument();
    expect(button('Reihenfolge veröffentlichen')).toBeDisabled();
    const group = within(screen.getByRole('list', { name: 'Angepinnt' }));
    expect(group.getAllByRole('listitem')[0]).toHaveTextContent('1foo');
    expect(
      screen.getByRole('heading', { name: 'Projekte anordnen' })
    ).toHaveFocus();
    button('foo verschieben').focus();
    await user.keyboard('{ArrowDown}');
    expect(group.getAllByRole('listitem')[0]).toHaveTextContent('1bar');
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(
      Response.json({
        changes: ['bar', 'foo', 'other'].map((id, i) => ({
          id,
          revision: 3,
          publishedRevision: 1,
          publishedOrder: i === 2 ? 1 : i + 1,
          draftOrder: i === 2 ? 1 : i + 1,
          publishedPin: i === 2 ? null : i + 1,
          draftPin: i === 2 ? null : i + 1,
        })),
        refreshPending: false,
      })
    );
    await user.click(button('Reihenfolge veröffentlichen'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe('/api/website/order');
    expect(JSON.parse(init.body)).toEqual({
      section: 'projects',
      pinned: [
        { id: 'bar', revision: 2 },
        { id: 'foo', revision: 2 },
      ],
      entries: [{ id: 'other', revision: 2 }],
    });
    expect(
      await screen.findByRole('button', { name: 'Entwurf bar bearbeiten' })
    ).toHaveTextContent('Platz 1');
    expect(button('Entwurf secret bearbeiten')).toBeVisible();
    expect(refresh).toHaveBeenCalledOnce();
  });
  it('shows the published order and keeps a failed rearrangement available until cancellation', async () => {
    const user = userEvent.setup();
    render(
      <SectionWorkspace
        {...props}
        section="mascots"
        initial={[mascot('buddy', 10, 1), mascot('dotty', 1, 10)]}
      />
    );
    await user.click(button('Anordnen'));
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('1dotty');
    await user.click(button('buddy nach oben'));
    fetcher.mockResolvedValueOnce(new Response(null, { status: 409 }));
    await user.click(button('Reihenfolge veröffentlichen'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'inzwischen geändert'
    );
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('1buddy');
    await user.click(button('Abbrechen'));
    await user.click(button('Anordnen'));
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('1dotty');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });
});
