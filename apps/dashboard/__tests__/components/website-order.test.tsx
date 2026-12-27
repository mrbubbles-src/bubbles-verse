import type { ProjectRecord } from '@/lib/website-projects/contract';
import type { SectionRecord } from '@/lib/website-sections/contract';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectWorkspace } from '@/components/website-projects/workspace';
import { SectionWorkspace } from '@/components/website-sections/workspace';

vi.mock('next/image', () => ({ default: () => null }));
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
  });
});
