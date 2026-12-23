'use client';

import { useSyncExternalStore } from 'react';

// Hydration is a one-way transition that React tracks for each mounted tree.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** Return false on the server and during hydration, then true in the live browser. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
