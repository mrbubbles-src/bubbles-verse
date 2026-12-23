import { create } from 'zustand';

type SessionMessage = { owner: string; text: string };

interface UiState {
  hydration: 'initial' | 'loaded' | 'ready';
  sessionMessage: SessionMessage | null;
  sessionMessageShown: boolean;
  setSessionMessageShown: (message?: SessionMessage) => void;
  logSheetOpen: boolean;
  setLogSheetOpen: (open: boolean) => void;
}

/**
 * Tracks ephemeral UI state that resets on every app session.
 * No persistence — the flag lives only in memory.
 */
export const useUiStore = create<UiState>()((set) => ({
  hydration: 'initial',
  sessionMessage: null,
  sessionMessageShown: false,

  setSessionMessageShown: (message) => {
    set((state) =>
      state.sessionMessageShown
        ? state
        : { sessionMessageShown: true, sessionMessage: message ?? null }
    );
  },

  logSheetOpen: false,

  setLogSheetOpen: (open: boolean) => {
    set({ logSheetOpen: open });
  },
}));
