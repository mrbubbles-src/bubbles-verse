'use client';

import { getTodayString, getWeekStart } from '@/lib/dates';
import { getRandomMessage } from '@/lib/messages';

import { useEffect, useId } from 'react';

import { MotivationalMessage } from '@/components/shared/motivational-message';
import { useSettingsStore } from '@/hooks/use-settings-store';
import { useUiStore } from '@/hooks/use-ui-store';

/**
 * Shows one contextual message per in-memory session:
 * - `weekly-reset` on the first open of a new week (storage-backed, once/week)
 * - `session-start` on every other session load
 *
 * The session flag (`sessionMessageShown`) prevents re-triggering on same-session
 * navigations even after the weekly-reset message has been shown.
 */
export function SessionStartMessage() {
  const owner = useId();
  const ready = useUiStore((s) => s.hydration === 'ready');
  const message = useUiStore((s) =>
    s.sessionMessage?.owner === owner ? s.sessionMessage.text : null
  );

  useEffect(() => {
    // Only the first mounted welcome in this session may consume the weekly message.
    const ui = useUiStore.getState();
    if (!ready || ui.sessionMessageShown) return;
    const settings = useSettingsStore.getState();
    const week = getWeekStart(getTodayString());
    const newWeek = settings.getSetting('weeklyResetShownForWeek') !== week;
    ui.setSessionMessageShown({
      owner,
      text: getRandomMessage(newWeek ? 'weekly-reset' : 'session-start'),
    });
    if (newWeek) settings.setSetting('weeklyResetShownForWeek', week);
  }, [owner, ready]);

  if (!message) {
    return null;
  }

  return (
    <MotivationalMessage
      message={message}
      className="mx-auto w-full max-w-none"
    />
  );
}
