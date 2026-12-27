'use client';

import { useEffect } from 'react';

import { useSearchParams } from 'next/navigation';

// Consume the navigation intent once. Returning to the list and reloading
// must not unexpectedly open another blank editor.
export function useCreateShortcut() {
  const create = useSearchParams()?.get('create');
  useEffect(() => {
    if (!create) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('create') !== create) return;
    url.searchParams.delete('create');
    window.history.replaceState(null, '', url);
  }, [create]);
  return create;
}
