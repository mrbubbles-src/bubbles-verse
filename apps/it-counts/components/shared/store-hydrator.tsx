'use client';

import { useEffect } from 'react';

import { useActivityStore } from '@/hooks/use-activity-store';
import {
  LEVEL_ONE_START_DATE_LOCK_KEY,
  useLevelStore,
} from '@/hooks/use-level-store';
import { useSettingsStore } from '@/hooks/use-settings-store';
import { useUiStore } from '@/hooks/use-ui-store';

/**
 * Hydrates activity, level, and settings stores from localStorage on mount.
 * Must be rendered as a client component inside the server layout.
 */
export function StoreHydrator() {
  const loadEntries = useActivityStore((s) => s.loadFromStorage);
  const entries = useActivityStore((s) => s.entries);
  const loadLevel = useLevelStore((s) => s.loadFromStorage);
  const currentLevel = useLevelStore((s) => s.levelState.level);
  const syncXpFromEntries = useLevelStore((s) => s.syncXpFromEntries);
  const loadSettings = useSettingsStore((s) => s.loadFromStorage);
  const levelOneStartDateLocked = useSettingsStore(
    (s) => s.settings[LEVEL_ONE_START_DATE_LOCK_KEY] === true
  );
  const setSetting = useSettingsStore((s) => s.setSetting);
  const loaded = useUiStore((s) => s.hydration !== 'initial');

  useEffect(() => {
    // Strict Mode can replay this effect before the next render.
    if (useUiStore.getState().hydration !== 'initial') return;
    loadEntries();
    loadLevel();
    loadSettings();
    useUiStore.setState({ hydration: 'loaded' });
  }, [loadEntries, loadLevel, loadSettings]);

  useEffect(() => {
    // Don't persist the initial empty render, even if React replays effects.
    if (!loaded) return;

    const shouldEstablishLevelOneAnchor =
      currentLevel === 1 &&
      levelOneStartDateLocked === false &&
      entries.length > 0;

    syncXpFromEntries(
      entries,
      shouldEstablishLevelOneAnchor
        ? { establishLevelOneAnchor: true }
        : undefined
    );

    if (shouldEstablishLevelOneAnchor) {
      setSetting(LEVEL_ONE_START_DATE_LOCK_KEY, true);
    }
    if (useUiStore.getState().hydration === 'loaded')
      useUiStore.setState({ hydration: 'ready' });
  }, [
    loaded,
    currentLevel,
    entries,
    levelOneStartDateLocked,
    setSetting,
    syncXpFromEntries,
  ]);

  return null;
}
