'use client';

import { consumeDashboardLoginAttempt } from '@/lib/auth/login-feedback';

import { useEffect } from 'react';

import { toast } from '@bubbles/ui/lib/sonner';

import { useCopy } from '@/i18n/client';

/**
 * Shows a one-time success toast after a real dashboard login round-trip.
 *
 * The login page sets a short-lived browser flag before redirecting to GitHub.
 * After the protected dashboard layout mounts, this component consumes that
 * flag once and confirms the successful sign-in to the owner.
 *
 * @returns `null` because the component only coordinates side effects.
 */
export function LoginSuccessToast() {
  const { t } = useCopy();

  useEffect(() => {
    if (!consumeDashboardLoginAttempt()) return;
    toast.success(t('Erfolgreich angemeldet.'));
  }, [t]);

  return null;
}
