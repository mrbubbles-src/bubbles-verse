import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectTextEditor } from '@/components/project-texts/editor';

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
const profile = {
  id: 'a12efafe-6ec1-4568-9d07-dfac3a064e22',
  label: 'Konto 1',
};
const ready = { kind: 'ready', models: [{ id: 'little', label: 'Small' }] };
const german = [
  {
    featuredDescription: 'Ich zähle Spaziergänge.',
    shortDescription: 'Das zählt.',
  },
  {
    featuredDescription: 'Ich gehe eine Runde.',
    shortDescription: 'Kleine Schritte zählen.',
  },
];
const variants = german.map((de, i) => ({
  de,
  en:
    i === 0
      ? {
          featuredDescription: 'I count every walk.',
          shortDescription: 'It counts.',
        }
      : {
          featuredDescription: 'I go for a walk.',
          shortDescription: 'Small steps count.',
        },
}));
const button = (name: string) => screen.getByRole('button', { name });
const input = (name: string) => screen.getByRole('textbox', { name });
function answer(body: unknown) {
  fetcher.mockResolvedValueOnce(Response.json(body));
}
function change(name: string, value: string) {
  fireEvent.change(input(name), { target: { value } });
}
function request(index: number) {
  const [url, init] = fetcher.mock.calls[index]!;
  expect(url).toBe('/api/project-texts');
  expect(init.method).toBe('POST');
  return JSON.parse(init.body);
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetcher.mockReset());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('project text workspace', () => {
  it('does not apply suggestions from an HTTP error with a success-shaped body', async () => {
    const user = userEvent.setup();
    answer(ready);
    fetcher.mockResolvedValueOnce(
      Response.json({ kind: 'suggestions', variants }, { status: 503 })
    );
    render(<ProjectTextEditor sources={['api']} />);
    change('Projektname', 'Sternkarte');
    change('Stichpunkte', 'Ich markiere Sternbilder.');
    change('Angepinnt', 'Mein Entwurf');
    await user.click(button('KI-Vorschläge einblenden'));
    await user.click(
      await screen.findByRole('button', { name: 'Vorschläge erstellen' })
    );
    await screen.findByText(/Die Anfrage konnte nicht abgeschlossen werden/);
    expect(refresh).not.toHaveBeenCalled();
    expect(input('Angepinnt')).toHaveValue('Mein Entwurf');
    expect(
      screen.queryByText('Ich zähle Spaziergänge.')
    ).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('defaults to the local API and only changes billing on explicit choice, keeping manual text', async () => {
    const user = userEvent.setup();
    answer(ready);
    fetcher.mockResolvedValueOnce(
      Response.json({ kind: 'error', error: 'limit' }, { status: 429 })
    );
    answer({ ...ready, profile });
    answer(ready);
    render(<ProjectTextEditor sources={['api', 'chatgpt']} />);
    change('Projektname', 'Sternkarte');
    change('Stichpunkte', 'Ich markiere Sternbilder.');
    change('Angepinnt', 'Mein Entwurf');
    expect(fetcher).not.toHaveBeenCalled();
    await user.click(button('KI-Vorschläge einblenden'));
    await screen.findByText('Vorschläge erstellen');
    expect(request(0)).toEqual({ source: 'api', action: 'status' });
    expect(button('API-Guthaben')).toHaveAttribute('aria-pressed', 'true');
    await user.click(button('Vorschläge erstellen'));
    await screen.findByText(/Kontingent oder das Anfragelimit/);
    expect(request(1).source).toBe('api');
    expect(fetcher).toHaveBeenCalledTimes(2);
    await user.click(button('ChatGPT-Abo'));
    await screen.findByText(profile.label);
    expect(request(2)).toEqual({ source: 'chatgpt', action: 'status' });
    await user.click(button('API-Guthaben'));
    await waitFor(() =>
      expect(screen.queryByText(profile.label)).not.toBeInTheDocument()
    );
    expect(request(3)).toEqual({ source: 'api', action: 'status' });
    expect(input('Angepinnt')).toHaveValue('Mein Entwurf');
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('selects the exact draft when clipboard access is unavailable and reports success only after copying', async () => {
    const user = userEvent.setup();
    const write = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('Clipboard unavailable'))
      .mockResolvedValueOnce(undefined);
    render(<ProjectTextEditor sources={[]} />);
    const text = 'Nur meine Kurzfassung.';
    change('Weitere Projekte', text);
    await user.click(button('Weitere Projekte kopieren'));
    const field = input('Weitere Projekte') as HTMLTextAreaElement;
    expect(await screen.findByText(/Text markiert/)).toBeVisible();
    expect(field).toHaveFocus();
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(
      text
    );
    await user.click(button('Weitere Projekte kopieren'));
    expect(await screen.findByText('Kopiert')).toBeVisible();
    expect(write).toHaveBeenLastCalledWith(text);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('works manually with two separate languages and shared website character limits', async () => {
    const user = userEvent.setup();
    render(<ProjectTextEditor sources={[]} />);
    expect(
      screen.queryByText('KI-Vorschläge einblenden')
    ).not.toBeInTheDocument();
    change('Angepinnt', 'Hallo Köln');
    change('Weitere Projekte', '🐉'.repeat(47));
    expect(screen.getByText('47 / 47')).toBeInTheDocument();
    expect(button('Weitere Projekte kopieren')).toBeEnabled();
    change('Weitere Projekte', 'v'.repeat(48));
    expect(input('Weitere Projekte')).toBeInvalid();
    expect(button('Weitere Projekte kopieren')).toBeDisabled();
    await user.click(button('Englisch'));
    expect(input('Angepinnt')).toHaveValue('');
    change('Angepinnt', 'Hello Cologne');
    await user.click(button('Deutsch'));
    expect(input('Angepinnt')).toHaveValue('Hallo Köln');
    await user.click(button('Englisch'));
    expect(input('Angepinnt')).toHaveValue('Hello Cologne');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('previews just the selected field, protects existing targets and never saves them automatically', async () => {
    const user = userEvent.setup();
    render(<ProjectTextEditor sources={['api']} />);
    change('Stichpunkte', 'Nicht mitsenden');
    change('Angepinnt', 'Mein langer deutscher Text.');
    change('Weitere Projekte', 'Ein Spaziergang.');
    await user.click(button('Englisch'));
    change('Weitere Projekte', 'Existing English.');
    change('Angepinnt', 'Do not change.');
    await user.click(button('Deutsch'));
    answer(ready);
    answer({ kind: 'translation', fields: { shortDescription: 'A walk.' } });
    await user.click(button('Ins Englische übersetzen'));
    await screen.findByText('Übersetzung anfordern');
    expect(request(0)).toEqual({ source: 'api', action: 'status' });
    await user.click(screen.getByRole('checkbox', { name: 'Angepinnt' }));
    await user.click(button('Übersetzung anfordern'));
    await screen.findByRole('button', { name: 'Zieltexte ersetzen' });
    expect(request(1)).toEqual({
      source: 'api',
      action: 'translate',
      model: 'little',
      content: {
        from: 'de',
        topic: 'project',
        fields: { shortDescription: 'Ein Spaziergang.' },
      },
    });
    expect(screen.getByText('Existing English.')).toBeVisible();
    expect(input('Weitere Projekte')).toHaveValue('Ein Spaziergang.');
    change('Weitere Projekte', 'Schreibpause.');
    expect(
      screen.queryByRole('button', { name: 'Zieltexte ersetzen' })
    ).toBeNull();
    change('Weitere Projekte', 'Ein Spaziergang.');
    await user.click(button('Zieltexte ersetzen'));
    expect(input('Weitere Projekte')).toHaveValue('A walk.');
    expect(input('Angepinnt')).toHaveValue('Do not change.');
    await user.click(button('Deutsch'));
    expect(input('Weitere Projekte')).toHaveValue('Ein Spaziergang.');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('requests only on a click and asks before replacing either field', async () => {
    const user = userEvent.setup();
    answer(ready);
    answer({ kind: 'suggestions', variants });
    render(<ProjectTextEditor sources={['api']} />);
    change('Angepinnt', 'Selbst geschrieben.');
    change('Weitere Projekte', 'Aus der alten Version.');
    expect(fetcher).not.toHaveBeenCalled();
    await user.click(button('KI-Vorschläge einblenden'));
    expect(await screen.findByText('Dein API-Guthaben')).toBeVisible();
    expect(screen.queryByText('Continue with ChatGPT')).not.toBeInTheDocument();
    expect(button('Vorschläge erstellen')).toBeDisabled();
    change('Projektname', 'It Counts');
    change('Stichpunkte', 'Ich gehe eine Runde.');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(request(0)).toEqual({ source: 'api', action: 'status' });
    await user.click(button('Vorschläge erstellen'));
    expect(request(1)).toEqual({
      source: 'api',
      action: 'suggest',
      model: 'little',
      title: 'It Counts',
      notes: 'Ich gehe eine Runde.',
    });
    await user.click(await screen.findByRole('button', { name: 'Variante B' }));
    await user.click(button('Langen Text übernehmen'));
    await user.click(button('Behalten'));
    expect(input('Angepinnt')).toHaveValue('Selbst geschrieben.');
    await user.click(button('Langen Text übernehmen'));
    await user.click(button('Ersetzen'));
    expect(input('Angepinnt')).toHaveValue(variants[1]!.de.featuredDescription);
    expect(input('Weitere Projekte')).toHaveValue('Aus der alten Version.');
    await user.click(button('Englisch'));
    expect(button('Variante B')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Small steps count.')).toBeVisible();
    expect(input('Angepinnt')).toHaveValue('');
    await user.click(button('Deutsch'));
    expect(button('Variante B')).toHaveAttribute('aria-pressed', 'true');
    expect(input('Angepinnt')).toHaveValue(variants[1]!.de.featuredDescription);
    await user.click(button('Englisch'));
    expect(screen.getByText('Small steps count.')).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(2);
    await user.click(button('Beide Sprachen übernehmen'));
    await user.click(button('Behalten'));
    expect(input('Angepinnt')).toHaveValue('');
    await user.click(button('Beide Sprachen übernehmen'));
    await user.click(button('Beide ersetzen'));
    expect(input('Angepinnt')).toHaveValue(variants[1]!.en.featuredDescription);
    expect(input('Weitere Projekte')).toHaveValue(
      variants[1]!.en.shortDescription
    );
    await user.click(button('Deutsch'));
    expect(input('Weitere Projekte')).toHaveValue(
      variants[1]!.de.shortDescription
    );
    expect(button('Beide Sprachen übernommen')).toBeDisabled();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('uses low effort for short copy and applies a full bilingual pair in one action', async () => {
    const user = userEvent.setup();
    answer({
      kind: 'ready',
      models: [{ id: 'small', label: 'Small', efforts: ['low', 'high'] }],
    });
    answer({ kind: 'suggestions', variants });
    render(<ProjectTextEditor sources={['api']} />);
    await user.click(button('Englisch'));
    change('Projektname', 'It Counts');
    change('Stichpunkte', 'I count my steps.');
    await user.click(button('KI-Vorschläge einblenden'));
    expect(
      await screen.findByRole('combobox', { name: 'Denkstufe' })
    ).toHaveTextContent('Niedrig');
    await user.click(button('Vorschläge erstellen'));
    expect(request(1)).toEqual({
      action: 'suggest',
      source: 'api',
      notes: 'I count my steps.',
      title: 'It Counts',
      model: 'small',
      effort: 'low',
    });
    await user.click(
      await screen.findByRole('button', { name: 'Beide Sprachen übernehmen' })
    );
    expect(input('Angepinnt')).toHaveValue(variants[0]!.en.featuredDescription);
    await user.click(button('Deutsch'));
    expect(input('Angepinnt')).toHaveValue(variants[0]!.de.featuredDescription);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('preselects Luna for local copy without changing the catalog or charging for a suggestion', async () => {
    answer({
      kind: 'ready',
      models: [
        { id: 'gpt-6.3-astra', label: 'Astra', efforts: ['high'] },
        { id: 'gpt-6-luna', label: 'Luna', efforts: ['low', 'medium'] },
      ],
      profile,
    });
    const user = userEvent.setup();
    render(<ProjectTextEditor sources={['chatgpt']} />);
    await user.click(button('KI-Vorschläge einblenden'));
    expect(
      await screen.findByRole('combobox', { name: 'Modell' })
    ).toHaveTextContent('Luna');
    expect(
      screen.getByRole('combobox', { name: 'Denkstufe' })
    ).toHaveTextContent('Niedrig');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(request(0)).toEqual({ source: 'chatgpt', action: 'status' });
  });

  it('uses only the selected local plan and displays a limit without a paid fallback', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'open').mockReturnValue(null);
    answer({ kind: 'disconnected', profiles: [profile] });
    answer({ kind: 'authorization', url: 'https://auth.openai.com/example' });
    answer({ ...ready, profile, welcome: true });
    answer({ kind: 'error', error: 'limit' });
    answer({
      kind: 'disconnected',
      profiles: [profile],
      revocationPending: true,
    });
    render(<ProjectTextEditor sources={['chatgpt']} />);
    await user.click(button('KI-Vorschläge einblenden'));
    await user.click(
      await screen.findByRole('button', { name: 'Continue with ChatGPT' })
    );
    expect(request(1)).toEqual({
      source: 'chatgpt',
      action: 'connect',
      profileId: profile.id,
    });
    const link = await screen.findByRole('link', {
      name: 'Anmeldung erneut öffnen',
    });
    expect(link).toHaveAttribute('href', 'https://auth.openai.com/example');
    await user.click(button('Verbindung prüfen'));
    await user.click(await screen.findByRole('button', { name: 'Verstanden' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(screen.getByText(profile.label)).toBeVisible();
    change('Projektname', 'It Counts');
    change('Stichpunkte', 'Ich gehe eine Runde.');
    await user.click(button('Vorschläge erstellen'));
    expect(await screen.findByText(/Das Kontingent oder/)).toBeVisible();
    expect(request(3)).toMatchObject({
      source: 'chatgpt',
      action: 'suggest',
      profileId: profile.id,
    });
    expect(screen.queryByText('Dein API-Guthaben')).not.toBeInTheDocument();
    await user.click(button('Verbindung trennen'));
    expect(request(4)).toEqual({
      source: 'chatgpt',
      action: 'disconnect',
      profileId: profile.id,
    });
    expect(await screen.findByText(/Bitte prüfe den Widerruf/)).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(5);
  });
});
