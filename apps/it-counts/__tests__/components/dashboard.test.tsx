import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Home from '@/app/[lang]/page';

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

vi.mock('@/hooks/use-settings-store', () => ({
  useSettingsStore: vi.fn((selector) =>
    selector({
      settings: {},
      loadFromStorage: vi.fn(),
      getSetting: vi.fn(() => undefined),
      setSetting: vi.fn(),
    })
  ),
}));

vi.mock('@/lib/messages', () => ({
  getRandomMessage: vi.fn((context: string) =>
    context === 'session-start'
      ? 'Everything you logged before still counts today.'
      : 'That counted.'
  ),
}));

describe('Dashboard Shell', () => {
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

  it('uses single-column mobile layout with max-w-md on desktop', () => {
    const { container } = render(<Home />);
    const main = container.querySelector('main');
    expect(main?.className).toMatch(/max-w-md/);
  });
});
