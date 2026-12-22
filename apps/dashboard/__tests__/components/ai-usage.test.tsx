import type { DailyUsage, UsageHistory } from '@/lib/ai-usage/history';

import { projectBudget, summarize } from '@/lib/ai-usage/history';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LastRequest } from '@/components/ai-usage/last-request';
import { UsageOverview } from '@/components/ai-usage/overview';

vi.mock('next/image', () => ({ default: () => null }));
const event: DailyUsage = {
  day: '2026-03-30',
  app: 'dashboard',
  feature: 'project-texts',
  source: 'api',
  model: 'gpt-6-luna',
  requests: 1,
  successes: 1,
  measured: 1,
  priced: 1,
  cacheReports: 1,
  writeReports: 1,
  reasoningReports: 1,
  input: 1000,
  output: 500,
  cached: 0,
  writes: 0,
  reasoning: 30,
  nanoUsd: 350000,
};
const history: UsageHistory = {
  today: event.day,
  days: [
    event,
    {
      ...event,
      day: '2026-03-24',
      source: 'chatgpt',
      model: 'gpt-6.2-sol',
      nanoUsd: 7000000,
    },
    { ...event, day: '2026-03-23', feature: 'another-feature' },
    { ...event, day: '2026-02-28' },
  ],
  recent: [
    {
      ...event,
      effort: 'low',
      outcome: 'success',
      write30m: 0,
      write12h: 0,
      time: '11:42',
    },
  ],
};

describe('AI usage report', () => {
  it('uses inclusive Berlin dates across daylight saving and separates billing sources and tasks', () => {
    const report = summarize(history, 7);
    expect(report.series).toHaveLength(7);
    expect(report.series[0]).toMatchObject({
      day: '2026-03-24',
      api: 0,
      chatgpt: 1500,
    });
    expect(report.total.requests).toBe(2);
    expect(report.groups).toMatchObject([
      { label: 'Dashboard · Projekttexte', source: 'api', model: 'gpt-6-luna' },
      {
        label: 'Dashboard · Projekttexte',
        source: 'chatgpt',
        model: 'gpt-6.2-sol',
      },
    ]);
    const combined = summarize(
      { ...history, days: [event, { ...event, nanoUsd: null, priced: 0 }] },
      7
    );
    expect(combined.groups[0]).toMatchObject({
      label: 'Dashboard · Projekttexte',
      source: 'api',
      model: 'gpt-6-luna',
      requests: 2,
    });
    expect(combined.series.at(-1)).toMatchObject({
      apiUnpriced: 1,
      planUnpriced: 0,
    });
    expect(report.sources.api.nanoUsd).toBe(350000);
    expect(report.sources.chatgpt.nanoUsd).toBe(7000000);
    expect(summarize(history, 30).groups).toHaveLength(3);
    expect(summarize(history, 30).total.requests).toBe(3);
    expect(summarize(history, 90).total.requests).toBe(4);
  });
  it('includes all costs per success, refuses unknown prices and requires a valid budget', () => {
    const group = summarize(history, 7).sources.api;
    expect(projectBudget(group, 300)).toEqual({
      average: 350000,
      results: 8571,
    });
    expect(
      projectBudget({ ...group, requests: 2, priced: 2, nanoUsd: 700000 }, 300)
        ?.results
    ).toBe(4285);
    expect(projectBudget({ ...group, priced: 0 }, 300)).toBeNull();
    expect(projectBudget({ ...group, successes: 0 }, 300)).toBeNull();
    expect(projectBudget(group, 0)).toBeNull();
  });
  it('changes dates, budget and daily view without a new model request', async () => {
    const user = userEvent.setup();
    render(<UsageOverview history={history} />);
    await user.click(screen.getByRole('tab', { name: '7 Tage' }));
    expect(screen.getByText('≈ 8.571 Ergebnisse')).toBeVisible();
    expect(screen.getByText('≈ 428 Ergebnisse')).toBeVisible();
    const slider = screen.getByRole('slider', { name: 'Tag im Verlauf' });
    fireEvent.change(slider, { target: { value: '0' } });
    expect(slider).toHaveAttribute(
      'aria-valuetext',
      expect.stringContaining('1.500 ChatGPT')
    );
    const field = screen.getByLabelText('Budget in US-Dollar');
    fireEvent.change(field, { target: { value: '1,50' } });
    expect(screen.getByText('≈ 4.285 Ergebnisse')).toBeVisible();
    fireEvent.change(field, { target: { value: '-2' } });
    expect(screen.getByRole('alert')).toHaveTextContent('positiven Betrag');
    await user.click(screen.getByRole('tab', { name: '90 Tage' }));
    expect(screen.getByRole('slider')).toHaveAttribute('max', '89');
  });
  it('shows no fabricated usage or balance on an empty account', () => {
    render(
      <UsageOverview history={{ today: history.today, days: [], recent: [] }} />
    );
    expect(screen.getByText('Hier beginnt dein Verlauf')).toBeVisible();
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.queryByText(/100,00/)).toBeNull();
    expect(
      screen.getByRole('link', { name: 'ChatGPT und Orbit' })
    ).toHaveAttribute('href', 'https://chatgpt.com/settings/usage');
  });
  it('shows a cost comparison with a warning when a measurement was not stored', () => {
    render(
      <LastRequest
        usage={{ ...history.recent[0]!, saved: false, source: 'chatgpt' }}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('API-Vergleich');
    expect(screen.getByRole('status')).toHaveTextContent('0,00035 $');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'nicht im Verlauf gespeichert'
    );
  });
});
