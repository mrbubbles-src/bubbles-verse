import type { SectionRecord } from '@/lib/website-sections/contract';
import type { Section } from '@bubbles/website-content/sections';

import { measureUsage } from '@bubbles/ai/usage';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
const website = 'http://website.mrbubbles.test:3000';
const dotty: SectionRecord = {
  id: 'dotty',
  revision: 2,
  publishedRevision: 2,
  draft: {
    kind: 'mascot',
    name: 'Dotty',
    image: '/images/mascots/dotty.webp',
    order: 10,
    copy: {
      de: { line: 'Das zählt!', story: 'Er motiviert.' },
      en: { line: 'It counts!', story: 'He motivates.' },
    },
  },
};

function mount(section: Section, initial: SectionRecord[] = [], ai = false) {
  render(
    <SectionWorkspace
      section={section}
      sources={ai ? ['api'] : []}
      initial={initial}
      stage="development"
      website={website}
    />
  );
  return userEvent.setup();
}
const button = (name: string) => screen.getByRole('button', { name });
const input = (name: string) => screen.getByRole('textbox', { name });
const dialog = () => within(screen.getByRole('alertdialog'));
function edit(name: string, value: string) {
  fireEvent.change(input(name), { target: { value } });
}
function payload(index: number) {
  const [url, init] = fetcher.mock.calls[index]!;
  expect(url).toBe('/api/website/sections');
  return JSON.parse(init.body);
}
beforeEach(() => vi.stubGlobal('fetch', fetcher.mockReset()));
afterEach(() => vi.unstubAllGlobals());

describe('website section editor', () => {
  function prepare(fields: Record<string, string>) {
    fetcher.mockResolvedValueOnce(
      Response.json({
        kind: 'ready',
        models: [{ id: 'small', label: 'Small' }],
      })
    );
    fetcher.mockResolvedValueOnce(
      Response.json({
        kind: 'translation',
        fields,
        usage: {
          ...measureUsage({ source: 'api', model: 'small' }, 'success'),
          saved: true,
        },
      })
    );
  }
  it('can translate an individual role without sending the employer, dates or other roles', async () => {
    const user = mount('career', [], true);
    await user.click(button('Neue Station'));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Beruf oder Ausbildung' })
    );
    edit('Unternehmen oder Einrichtung', 'DCI');
    edit('Rollenbezeichnung', 'Tutor');
    await user.click(button('Rolle hinzufügen'));
    edit('Rollenbezeichnung', 'Lehrer');
    prepare({ title: 'Teacher' });
    await user.click(button('Ins Englische übersetzen'));
    await user.click(
      await screen.findByRole('combobox', { name: 'Bereich übersetzen' })
    );
    await user.click(
      await screen.findByRole('option', { name: /Rolle 2.*Lehrer/ })
    );
    await user.click(button('Übersetzung anfordern'));
    await user.click(
      await screen.findByRole('button', { name: 'Übersetzung übernehmen' })
    );
    expect(JSON.parse(fetcher.mock.calls[1]![1].body).content).toEqual({
      topic: 'role',
      from: 'de',
      fields: { title: 'Lehrer' },
    });
    expect(input('Rollenbezeichnung')).toHaveValue('Teacher');
    expect(refresh).toHaveBeenCalledOnce();
    expect(input('Unternehmen oder Einrichtung')).toHaveValue('DCI');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('edits separate image descriptions without leaking one language into the other', async () => {
    const user = mount('mascots', [dotty]);
    await user.click(button('Dotty bearbeiten'));
    edit('Alternativtext', 'Eine gelbe Figur');
    await user.click(button('Englisch'));
    expect(input('Alternativtext')).toHaveValue('');
    edit('Alternativtext', 'A yellow character');
    await user.click(button('Deutsch'));
    expect(input('Alternativtext')).toHaveValue('Eine gelbe Figur');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('translates mascot copy from English without changing the source or publishing', async () => {
    const user = mount('mascots', [dotty], true);
    await user.click(button('Dotty bearbeiten'));
    await user.click(button('Englisch'));
    prepare({ line: 'Das zählt wirklich!', story: 'Er motiviert.' });
    await user.click(button('Ins Deutsche übersetzen'));
    await user.click(
      await screen.findByRole('button', { name: 'Übersetzung anfordern' })
    );
    await user.click(
      await screen.findByRole('button', { name: 'Zieltexte ersetzen' })
    );
    expect(input('Zitat')).toHaveValue('Das zählt wirklich!');
    expect(JSON.parse(fetcher.mock.calls[1]![1].body).content).toEqual({
      topic: 'mascot',
      from: 'en',
      fields: dotty.draft.copy.en,
    });
    await user.click(button('Englisch'));
    expect(input('Zitat')).toHaveValue('It counts!');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('starts with the real homepage copy and saves a bilingual draft without publishing', async () => {
    const user = mount('texts');
    expect(input('Begrüßung')).toHaveValue('Hey, ich bin');
    expect(input('Ort')).toHaveValue('Köln');
    expect(input('Land')).toHaveValue('Deutschland');
    edit('Ort', 'Aachen');
    edit('Kurzvorstellung', 'Mein eigener Einstieg.');
    await user.click(button('Englisch'));
    expect(input('Ort')).toHaveValue('Cologne');
    expect(input('Land')).toHaveValue('Germany');
    expect(input('Kurzvorstellung')).not.toHaveValue('Mein eigener Einstieg.');
    edit('Einleitung zum Bubbles-Verse', 'Meet my little helpers.');
    await user.click(button('Deutsch'));
    expect(input('Kurzvorstellung')).toHaveValue('Mein eigener Einstieg.');
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockImplementationOnce(async (_url, init) =>
      Response.json({
        record: {
          id: 'intro',
          revision: 1,
          publishedRevision: null,
          draft: JSON.parse(init.body).draft,
        },
      })
    );
    await user.click(button('Entwurf speichern'));
    await screen.findByText('Entwurf gespeichert');
    expect(payload(0)).toMatchObject({
      section: 'texts',
      action: 'create',
      draft: {
        kind: 'intro',
        order: 1,
        copy: {
          de: { hero: 'Mein eigener Einstieg.', city: 'Aachen' },
          en: { family: 'Meet my little helpers.' },
        },
      },
    });
    await user.click(button('Veröffentlichen'));
    expect(dialog().getByText(/auf Deutsch und Englisch/)).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('keeps new milestone periods independent and publishes both languages only after saving and confirming', async () => {
    const user = mount('career');
    await user.click(button('Neue Station'));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Persönliche Station' })
    );
    expect(
      screen.queryByLabelText('Unternehmen oder Einrichtung')
    ).not.toBeInTheDocument();
    const period = 'Zeitraum auf der Website';
    edit(period, 'Seit 2022');
    edit('Titel', 'Familie');
    edit('Beschreibung', 'Ehrenamtlich.');
    await user.click(button('Englisch'));
    expect(input(period)).toHaveValue('');
    expect(input('Titel')).toHaveValue('');
    edit(period, 'Since 2022');
    edit('Titel', 'Family');
    edit('Beschreibung', 'Voluntary work.');
    await user.click(button('Deutsch'));
    expect(input(period)).toHaveValue('Seit 2022');
    expect(input('Titel')).toHaveValue('Familie');
    const draft = {
      kind: 'milestone',
      order: 1,
      copy: {
        de: {
          periodLabel: 'Seit 2022',
          title: 'Familie',
          description: 'Ehrenamtlich.',
        },
        en: {
          periodLabel: 'Since 2022',
          title: 'Family',
          description: 'Voluntary work.',
        },
      },
    };
    const record = {
      id: 'family',
      draft,
      revision: 1,
      publishedRevision: null,
    };
    fetcher.mockResolvedValueOnce(Response.json({ record }));
    await user.click(button('Entwurf speichern'));
    await screen.findByText('Entwurf gespeichert');
    expect(payload(0)).toEqual({ section: 'career', action: 'create', draft });
    await user.click(button('Veröffentlichen'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(dialog().getByText(/lokalen Website/)).toBeVisible();
    fetcher.mockResolvedValueOnce(
      Response.json({
        record: { ...record, revision: 2, publishedRevision: 2 },
      })
    );
    await user.click(dialog().getByRole('button', { name: 'Veröffentlichen' }));
    expect(
      await screen.findByRole('link', { name: 'Website ansehen' })
    ).toHaveAttribute('href', website + '/de#werdegang');
    expect(payload(1)).toEqual({
      section: 'career',
      action: 'publish',
      id: 'family',
      revision: 1,
    });
  });
  it('moves a role by its handle while retaining both translations and the active selection', async () => {
    const user = mount('career');
    await user.click(button('Neue Station'));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Beruf oder Ausbildung' })
    );
    edit('Rollenbezeichnung', 'Tutor');
    await user.click(button('Rolle hinzufügen'));
    edit('Rollenbezeichnung', 'Dozent');
    await user.click(button('Englisch'));
    edit('Rollenbezeichnung', 'Instructor');
    await user.click(button('Anordnen'));
    fireEvent.keyDown(
      screen.getByRole('button', { name: /Instructor.*verschieben/ }),
      { key: 'Home' }
    );
    await user.click(button('Fertig'));
    expect(button('Rolle nach oben')).toBeDisabled();
    expect(input('Rollenbezeichnung')).toHaveValue('Instructor');
    await user.click(button('Deutsch'));
    expect(input('Rollenbezeichnung')).toHaveValue('Dozent');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('reorders and removes roles with their translations, and keeps unfinished drafts out of publication', async () => {
    const user = mount('career');
    await user.click(button('Neue Station'));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Beruf oder Ausbildung' })
    );
    edit('Unternehmen oder Einrichtung', 'DCI');
    edit('Rollenbezeichnung', 'Kurs');
    await user.click(button('Rolle hinzufügen'));
    edit('Rollenbezeichnung', 'Tutor');
    await user.click(button('Englisch'));
    edit('Rollenbezeichnung', 'Mentor');
    await user.click(button('Rolle nach oben'));
    expect(button('Rolle nach oben')).toBeDisabled();
    expect(input('Rollenbezeichnung')).toHaveValue('Mentor');
    await user.click(button('Deutsch'));
    expect(input('Rollenbezeichnung')).toHaveValue('Tutor');
    await user.click(button('Rolle entfernen'));
    await user.click(dialog().getByRole('button', { name: 'Rolle entfernen' }));
    expect(input('Rollenbezeichnung')).toHaveValue('Kurs');
    expect(
      screen.queryByRole('button', { name: 'Rolle entfernen' })
    ).not.toBeInTheDocument();
    fetcher.mockImplementationOnce(async (_url, init) =>
      Response.json({
        record: {
          id: 'dci',
          revision: 1,
          publishedRevision: null,
          draft: JSON.parse(init.body).draft,
        },
      })
    );
    await user.click(button('Entwurf speichern'));
    await screen.findByText('Entwurf gespeichert');
    expect(button('Veröffentlichen')).toBeDisabled();
    expect(payload(0).draft.positions).toHaveLength(1);
  });
  it('handles linked mascots without removing the current publication on conflict', async () => {
    const user = mount('mascots', [dotty]);
    await user.click(button('Dotty bearbeiten'));
    await user.click(button('Englisch'));
    expect(input('Zitat')).toHaveValue('It counts!');
    expect(
      screen.getByRole('link', { name: 'Website ansehen' })
    ).toHaveAttribute('href', website + '/en#dotty');
    await user.click(button('Von Website nehmen'));
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(
      Response.json({ error: 'Noch verknüpft.' }, { status: 409 })
    );
    await user.click(
      dialog().getByRole('button', { name: 'Von Website nehmen' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Noch verknüpft.'
    );
    expect(payload(0)).toEqual({
      section: 'mascots',
      action: 'withdraw',
      id: 'dotty',
      revision: 2,
    });
    expect(screen.getByRole('link', { name: 'Website ansehen' })).toBeVisible();
    await user.click(button('Zurück'));
    expect(button('Dotty bearbeiten')).toBeVisible();
  });
  it('sends mascot images to their own upload path and discards local edits only on confirmation', async () => {
    const user = mount('mascots');
    await user.click(button('Neues Maskottchen'));
    edit('Name', 'Mika');
    const file = new File(['image'], 'art.png', { type: 'image/png' });
    fetcher.mockResolvedValueOnce(
      Response.json({
        url: 'https://res.cloudinary.com/demo/test.webp',
        width: 64,
        height: 64,
      })
    );
    await user.upload(screen.getByLabelText('Maskottchenbild'), file);
    await waitFor(() => expect(button('Zurück')).toBeEnabled());
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      '/api/website/projects/image?target=mascots'
    );
    await user.click(button('Zurück'));
    await user.click(
      dialog().getByRole('button', { name: 'Änderungen verwerfen' })
    );
    await user.click(button('Neues Maskottchen'));
    expect(input('Name')).toHaveValue('');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

it('restores homepage defaults only on confirmation and keeps the saved draft', async () => {
  const { defaultHomeTexts } =
    await import('@bubbles/website-content/home-copy');
  const record: SectionRecord = {
    id: 'intro',
    revision: 4,
    publishedRevision: 4,
    draft: { kind: 'intro', order: 1, copy: defaultHomeTexts },
  };
  const user = mount('texts', [record]);
  const label = 'Standardtexte wiederherstellen';
  await user.click(button(label));
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValueOnce(
    Response.json({
      record: { ...record, revision: 5, publishedRevision: null },
    })
  );
  await user.click(dialog().getByRole('button', { name: label }));
  expect(payload(0)).toEqual({
    section: 'texts',
    action: 'withdraw',
    id: 'intro',
    revision: 4,
  });
  await screen.findByText('Entwurf gespeichert');
  expect(input('Begrüßung')).toHaveValue(defaultHomeTexts.de.greeting);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
