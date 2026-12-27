import { saveCurrentLevel, saveEntries } from '@/lib/storage';

import { StrictMode } from 'react';

import { startVt } from '@bubbles/theme';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LevelUpPage from '@/app/[lang]/level-up/page';
import { StoreHydrator } from '@/components/shared/store-hydrator';
import { useLevelStore } from '@/hooks/use-level-store';
import { useUiStore } from '@/hooks/use-ui-store';

const mockPush = vi.fn();
const mockRedirect = vi.hoisted(() => vi.fn(() => null));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  redirect: mockRedirect,
}));

vi.mock('@bubbles/theme', () => ({
  startVt: vi.fn((cb: () => void) => cb()),
}));

const mockTriggerLevelUp = vi.fn();

const eligibleState = {
  levelState: { level: 2, startDate: '2025-12-01', xp: 115, overXp: 15 },
  isEligible: true,
  triggerLevelUp: mockTriggerLevelUp,
};

describe('LevelUpPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Exercise the browser fallback when a drawing context is unavailable.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    useUiStore.setState({ hydration: 'ready' });
    useLevelStore.setState(eligibleState);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('skips the canvas work for reduced motion and keeps the level action available', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    render(<LevelUpPage />);
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /start level 3/i })
    ).toBeEnabled();
  });

  it('waits for the local XP calculation on a direct visit', () => {
    useUiStore.setState({ hydration: 'loaded' });
    useLevelStore.setState({ isEligible: false });
    render(<LevelUpPage />);
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Loading activity');
  });

  it('recomputes XP before redirecting on a real cold start, including Strict Mode replay', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 3, 7, 10));
      useUiStore.setState({ hydration: 'initial' });
      useLevelStore.setState({ isEligible: false });
      saveCurrentLevel({ level: 2, startDate: '2026-03-01', xp: 0, overXp: 0 });
      saveEntries(
        Array.from({ length: 20 }, (_, i) => {
          const date = '2026-03-' + String(i + 1).padStart(2, '0');
          return {
            id: String(i),
            date,
            durationMin: 30,
            loggedAt: date + 'T12:00:00.000Z',
          };
        })
      );
      render(
        <StrictMode>
          <StoreHydrator />
          <LevelUpPage />
        </StrictMode>
      );
      expect(mockRedirect).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { name: 'Level 2 complete' })
      ).toBeInTheDocument();
      expect(useLevelStore.getState().levelState.xp).toBe(100);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a level locked when a same-day entry predates its start', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 3, 7, 10));
      useUiStore.setState({ hydration: 'initial' });
      saveCurrentLevel({
        level: 2,
        startDate: '2026-03-01',
        levelStartAt: new Date(2026, 2, 1, 12).toISOString(),
        xp: 0,
        overXp: 0,
      });
      const entry = (day: number, hour: number, durationMin: number) => ({
        id: `${day}-${hour}`,
        date: '2026-03-' + String(day).padStart(2, '0'),
        durationMin,
        loggedAt: new Date(2026, 2, day, hour).toISOString(),
      });
      // The next 19 days earn 95 XP. Only the afternoon adds 2 XP on day one.
      saveEntries([
        entry(1, 10, 30),
        entry(1, 13, 10),
        ...Array.from({ length: 19 }, (_, i) => entry(i + 2, 12, 30)),
      ]);
      render(
        <>
          <StoreHydrator />
          <LevelUpPage />
        </>
      );
      expect(useLevelStore.getState().levelState.xp).toBe(97);
      expect(mockRedirect).toHaveBeenCalledWith('/en');
      expect(screen.queryByRole('heading')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('redirects to the dashboard only after checking eligibility', () => {
    useLevelStore.setState({ isEligible: false });
    render(<LevelUpPage />);
    expect(mockRedirect).toHaveBeenCalledWith('/en');
  });

  it('renders the completed level summary when eligible', () => {
    render(<LevelUpPage />);
    expect(
      screen.getByRole('heading', { name: /Level 2 complete/i })
    ).toBeInTheDocument();
  });

  it('shows total XP earned', () => {
    render(<LevelUpPage />);
    expect(screen.getByText(/115/)).toBeInTheDocument();
  });

  it('shows OverXP amount', () => {
    render(<LevelUpPage />);
    expect(screen.getByText(/\+15/)).toBeInTheDocument();
  });

  it('shows pace indicator', () => {
    render(<LevelUpPage />);
    // overXp: 15 → "Slightly over"
    expect(screen.getByText(/Slightly over/i)).toBeInTheDocument();
  });

  it('shows next level requirements', () => {
    render(<LevelUpPage />);
    // Level 3 requirements from LEVEL_DEFINITIONS
    expect(screen.getByText(/12 XP per week/i)).toBeInTheDocument();
  });

  it('shows next level unlocked abilities', () => {
    render(<LevelUpPage />);
    expect(screen.getByText(/Higher weekly target/i)).toBeInTheDocument();
  });

  it('renders the Start Level CTA button with correct label', () => {
    render(<LevelUpPage />);
    expect(
      screen.getByRole('button', { name: /start level 3/i })
    ).toBeInTheDocument();
  });

  it('calls triggerLevelUp and navigates to dashboard on CTA click', () => {
    render(<LevelUpPage />);
    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith('2d');
    const btn = screen.getByRole('button', { name: /start level 3/i });
    fireEvent.click(btn);
    expect(mockTriggerLevelUp).toHaveBeenCalledTimes(1);
    expect(startVt).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/en');
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
