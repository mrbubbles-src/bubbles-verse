import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Home from '@/app/[lang]/page';
import { useUiStore } from '@/hooks/use-ui-store';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@bubbles/theme', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  ThemeToggle: () => <button aria-label="Toggle theme">theme</button>,
  useTheme: () => ({
    resolvedTheme: 'dark',
    theme: 'dark',
    setTheme: vi.fn(),
    isHydrated: true,
  }),
  startVt: vi.fn((cb: () => void) => cb()),
}));

vi.mock('@/hooks/use-level-store', () => ({
  useLevelStore: vi.fn((selector) =>
    selector({
      levelState: { level: 1, startDate: '2026-04-07', xp: 0, overXp: 0 },
      isEligible: false,
      syncXpFromEntries: vi.fn(),
      loadFromStorage: vi.fn(),
      triggerLevelUp: vi.fn(),
    })
  ),
}));

vi.mock('@/hooks/use-activity-store', () => ({
  useActivityStore: vi.fn((selector) =>
    selector({
      entries: [],
      addEntry: vi.fn(),
      addDurationEntry: vi.fn(() => ({
        entry: {
          id: 'entry-1',
          date: '2026-04-07',
          durationMin: 30,
          loggedAt: '2026-04-07T10:00:00.000Z',
        },
        xpEarned: 5,
        dailyXpToday: 5,
        nextEntries: [
          {
            id: 'entry-1',
            date: '2026-04-07',
            durationMin: 30,
            loggedAt: '2026-04-07T10:00:00.000Z',
          },
        ],
      })),
      loadFromStorage: vi.fn(),
      getDailyEntries: () => [],
      getDailyTotalMinutes: () => 0,
      getWeeklyEntries: () => [],
      getWeeklyXp: () => 0,
    })
  ),
}));

vi.mock('@/hooks/use-settings-store', () => {
  const state = {
    settings: {},
    loadFromStorage: vi.fn(),
    getSetting: vi.fn(() => undefined),
    setSetting: vi.fn(),
  };
  return {
    useSettingsStore: Object.assign(
      vi.fn((select) => select(state)),
      { getState: () => state }
    ),
  };
});

vi.mock('@/lib/messages', () => ({
  getRandomMessage: vi.fn((context: string) =>
    context === 'session-start'
      ? 'Everything you logged before still counts today.'
      : 'That counted.'
  ),
}));

describe('Dashboard Shell', () => {
  beforeEach(() => {
    useUiStore.setState({
      hydration: 'ready',
      sessionMessage: null,
      sessionMessageShown: false,
    });
  });

  it('waits for the local snapshot instead of showing an empty level during startup', () => {
    useUiStore.setState({ hydration: 'initial' });
    render(<Home />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading activity');
    expect(screen.queryByLabelText('0 of 100 XP')).toBeNull();
    act(() => {
      useUiStore.setState({ hydration: 'loaded' });
    });
    expect(screen.queryByLabelText('0 of 100 XP')).toBeNull();
    act(() => {
      useUiStore.setState({ hydration: 'ready' });
    });
    expect(screen.getByLabelText('0 of 100 XP')).toBeInTheDocument();
    expect(screen.queryByText(/Loading activity/)).toBeNull();
  });

  it('renders the XP hero number', () => {
    render(<Home />);
    expect(screen.getByLabelText('0 of 100 XP')).toBeInTheDocument();
  });

  it('renders the weekly summary section', () => {
    render(<Home />);
    expect(screen.getByText(/this week/i)).toBeInTheDocument();
  });

  it('renders the level requirements section', () => {
    render(<Home />);
    expect(screen.getByText(/requirements/i)).toBeInTheDocument();
  });

  it('renders the unlocked abilities section', () => {
    render(<Home />);
    expect(screen.getByText(/unlocked/i)).toBeInTheDocument();
  });

  it('keeps progress visible and reveals details for the current level on demand', () => {
    render(<Home />);
    const button = screen.getByRole('button', { name: 'Level details' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Requirements')).not.toBeVisible();
    expect(screen.getByLabelText('0 of 100 XP')).toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Requirements')).toBeVisible();
    expect(screen.getByText('Unlocked')).toBeVisible();
  });

  it('uses single-column mobile layout with max-w-md on desktop', () => {
    const { container } = render(<Home />);
    const main = container.querySelector('main');
    expect(main?.className).toMatch(/max-w-md/);
  });
});
