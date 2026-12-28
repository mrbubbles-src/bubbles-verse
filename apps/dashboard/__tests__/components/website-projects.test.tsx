import type { ProjectRecord } from '@/lib/website-projects/contract';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { projectDraft } from '@bubbles/website-content/projects';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectWorkspace } from '@/components/website-projects/workspace';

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
const website = 'http://website.mrbubbles.test:3000';
const sample: ProjectRecord = {
  id: 'one',
  revision: 2,
  publishedPin: 1,
  publishedRevision: 2,
  draft: {
    title: 'Nachtkarte',
    pin: 1,
    order: 1,
    copy: {
      de: {
        shortDescription: 'Sterne in Köln',
        featuredDescription: 'Die Karte für meine Spaziergänge.',
      },
      en: {
        shortDescription: 'Stars over Cologne',
        featuredDescription: 'A sky map for my walks.',
      },
    },
    alt: { de: '', en: '' },
  },
};
function mount(rows: ProjectRecord[] = [sample]) {
  render(
    <ProjectWorkspace
      initial={rows}
      stage="development"
      sources={[]}
      website={website}
    />
  );
  return userEvent.setup();
}
const button = (name: string) => screen.getByRole('button', { name });
const input = (name: string | RegExp) => screen.getByRole('textbox', { name });
function edit(name: string | RegExp, value: string) {
  fireEvent.change(input(name), { target: { value } });
}
function action(index: number) {
  const [url, init] = fetcher.mock.calls[index]!;
  expect(url).toBe('/api/website/projects');
  return JSON.parse(init.body);
}
beforeEach(() => {
  vi.stubGlobal('fetch', fetcher.mockReset());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('project management', () => {
  it('switches the website preview independently of the English editing interface', async () => {
    render(
      <LanguageProvider language="en">
        <ProjectWorkspace
          initial={[sample]}
          stage="development"
          sources={[]}
          website={website}
        />
      </LanguageProvider>
    );
    const user = userEvent.setup();
    await user.click(button('Nachtkarte – edit'));
    expect(input('Project name')).toHaveValue('Nachtkarte');
    expect(input('Other projects')).toHaveValue(
      sample.draft.copy.de.shortDescription
    );
    expect(screen.getByRole('link', { name: 'View website' })).toHaveAttribute(
      'href',
      website + '/de#projekte'
    );
    await user.click(button('English'));
    expect(input('Other projects')).toHaveValue(
      sample.draft.copy.en.shortDescription
    );
    expect(screen.getByRole('link', { name: 'View website' })).toHaveAttribute(
      'href',
      website + '/en#projekte'
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('saves manually without AI, retains both languages and publishes only the stored revision after confirmation', async () => {
    const user = mount([]);
    await user.click(button('Neues Projekt'));
    expect(
      screen.queryByText('Textvorschläge mit Orbit')
    ).not.toBeInTheDocument();
    edit('Projektname', 'Nachtkarte');
    edit('Weitere Projekte', sample.draft.copy.de.shortDescription);
    edit('Angepinnt', sample.draft.copy.de.featuredDescription);
    edit(/Live-Website/, 'http://example.test');
    expect(button('Entwurf speichern')).toBeDisabled();
    edit(/Live-Website/, 'https://example.test');
    edit(/GitHub/, 'https://github.com/me/sky');
    await user.click(button('Englisch'));
    edit('Weitere Projekte', sample.draft.copy.en.shortDescription);
    edit('Angepinnt', sample.draft.copy.en.featuredDescription);
    expect(fetcher).not.toHaveBeenCalled();
    const draft = projectDraft.parse({
      ...sample.draft,
      pin: undefined,
      github: 'https://github.com/me/sky',
      live: 'https://example.test',
    });
    const record = {
      id: 'sky',
      draft,
      revision: 1,
      publishedRevision: null,
      publishedPin: null,
    };
    fetcher.mockResolvedValueOnce(Response.json({ record }));
    await user.click(button('Entwurf speichern'));
    await screen.findByText('Entwurf gespeichert');
    expect(refresh).toHaveBeenCalledOnce();
    expect(action(0)).toEqual({ action: 'create', draft });
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'target',
      '_blank'
    );
    await user.click(button('Veröffentlichen'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    const dialog = within(screen.getByRole('alertdialog'));
    expect(dialog.getByText(/lokalen Website/)).toBeVisible();
    fetcher.mockResolvedValueOnce(
      Response.json({
        record: { ...record, revision: 2, publishedRevision: 2 },
        refreshPending: true,
      })
    );
    await user.click(dialog.getByRole('button', { name: 'Veröffentlichen' }));
    await screen.findByText('Website aktualisieren');
    expect(action(1)).toEqual({ action: 'publish', id: 'sky', revision: 1 });
    fetcher.mockResolvedValueOnce(Response.json({ refreshed: true }));
    await user.click(button('Website aktualisieren'));
    await waitFor(() =>
      expect(
        screen.queryByText('Website aktualisieren')
      ).not.toBeInTheDocument()
    );
    expect(action(2)).toEqual({ action: 'refresh' });
    expect(refresh).toHaveBeenCalledTimes(2);
    await user.click(button('Projekte'));
    expect(
      within(
        screen.getByRole('region', { name: 'Weitere Projekte' })
      ).getByText('Nachtkarte')
    ).toBeVisible();
  });
  it('keeps unsaved input on conflicts and asks before leaving', async () => {
    const user = mount();
    await user.click(button('Nachtkarte bearbeiten'));
    edit('Projektname', 'Winterhimmel');
    fetcher.mockResolvedValueOnce(
      Response.json({ error: 'Neuere Fassung vorhanden.' }, { status: 409 })
    );
    await user.click(button('Entwurf speichern'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Neuere Fassung'
    );
    expect(input('Projektname')).toHaveValue('Winterhimmel');
    expect(action(0)).toMatchObject({ action: 'save', revision: 2, id: 'one' });
    expect(refresh).not.toHaveBeenCalled();
    await user.click(button('Projekte'));
    await user.click(button('Abbrechen'));
    expect(input('Projektname')).toHaveValue('Winterhimmel');
  });
  it('links published mascots by stable ID and uses the current name in the preview', async () => {
    const user = userEvent.setup();
    const draft = {
      ...sample.draft,
      mascotId: 'mascot-12',
      copy: {
        ...sample.draft.copy,
        de: {
          ...sample.draft.copy.de,
          featuredDescription: 'Mit {mascot} unterm Sternenhimmel.',
        },
      },
    };
    render(
      <ProjectWorkspace
        initial={[{ ...sample, draft }]}
        stage="development"
        sources={[]}
        website={website}
        mascots={[{ id: 'mascot-12', name: 'Lumo' }]}
      />
    );
    await user.click(button('Nachtkarte bearbeiten'));
    expect(
      screen.getByRole('combobox', { name: 'Maskottchen' })
    ).toHaveTextContent('Lumo');
    expect(screen.getByText('Mit Lumo unterm Sternenhimmel.')).toBeVisible();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('changes image references only, keeps uploads separate and requests alt text in each language', async () => {
    const user = mount([
      {
        ...sample,
        draft: { ...sample.draft, image: '/images/teacherbuddy.webp' },
      },
    ]);
    await user.click(button('Nachtkarte bearbeiten'));
    await user.click(button('Bild entfernen'));
    expect(fetcher).not.toHaveBeenCalled();
    const file = new File(['demo'], 'private.png', { type: 'image/png' });
    fetcher.mockResolvedValueOnce(
      Response.json({
        url: 'https://res.cloudinary.com/demo/test.webp',
        width: 60,
        height: 40,
      })
    );
    await user.upload(screen.getByLabelText('Projektbild'), file);
    expect(fetcher.mock.calls[0]?.[0]).toBe('/api/website/projects/image');
    expect(Array.from(fetcher.mock.calls[0]?.[1].body.keys())).toEqual([
      'image',
    ]);
    expect(
      await screen.findByText(/Ergänze den Alternativtext auf Deutsch/)
    ).toBeVisible();
    edit('Alternativtext auf Deutsch', 'Sternkarte');
    expect(
      screen.getByText(/Ergänze den Alternativtext auf Englisch/)
    ).toBeVisible();
    await user.click(button('Englisch'));
    expect(input('Alternativtext auf Englisch')).toHaveValue('');
    edit('Alternativtext auf Englisch', 'A star chart');
    await user.click(button('Deutsch'));
    expect(input('Alternativtext auf Deutsch')).toHaveValue('Sternkarte');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
