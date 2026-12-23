import { loadTimerFavorites, saveTimer } from '@/lib/storage';

import { StrictMode } from 'react';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import QuizTimerCard, { TimerPresets } from '../quiz-timer-card';

it('writes exactly once per favorite change even in Strict Mode and reloads the three newest choices', async () => {
  localStorage.clear();
  const user = userEvent.setup();
  const applyPreset = vi.fn();
  const presets = (
    <StrictMode>
      <TimerPresets configuredTotal={75} applyPreset={applyPreset} />
    </StrictMode>
  );
  const first = render(presets);
  const favorite = () =>
    screen.getByRole('button', { name: 'Toggle favorite' });
  vi.clearAllMocks();
  await user.click(favorite());
  expect(localStorage.setItem).toHaveBeenCalledTimes(1);
  expect(loadTimerFavorites()).toEqual([300, 900, 75]);
  first.unmount();
  render(presets);
  expect(favorite()).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: '1m 15s' }));
  expect(applyPreset).toHaveBeenCalledWith(75);
  await user.click(favorite());
  expect(localStorage.setItem).toHaveBeenCalledTimes(2);
  expect(loadTimerFavorites()).toEqual([300, 900]);
});

it('plays the final alarm once and stops it on reset', () => {
  vi.useFakeTimers();
  const play = vi.fn().mockResolvedValue(undefined);
  const pause = vi.fn();
  vi.stubGlobal(
    'Audio',
    class {
      play = play;
      pause = pause;
      currentTime = 0;
    }
  );
  localStorage.clear();
  saveTimer({
    configuredTotalSeconds: 2,
    remainingSeconds: 2,
    isRunning: true,
    savedAt: Date.now(),
  });
  try {
    const { unmount } = render(
      <StrictMode>
        <QuizTimerCard />
      </StrictMode>
    );
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('00:00:00')).toBeInTheDocument();
    expect(play).toHaveBeenCalledTimes(1);
    pause.mockClear();
    act(() => screen.getByRole('button', { name: 'Reset timer' }).click());
    expect(screen.getByText('00:00:02')).toBeInTheDocument();
    expect(pause).toHaveBeenCalled();
    unmount();
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
