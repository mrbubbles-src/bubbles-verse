'use client';

import type { Language } from '@bubbles/ui/lib/languages';

import {
  readDashboardReturnMessage,
  rememberDashboardLoginAttempt,
} from '@/lib/auth/login-feedback';
import { getPublicDashboardEnv } from '@/lib/env';
import { createDashboardBrowserSupabaseClient } from '@/lib/supabase/client';

import { Suspense, useActionState, useEffect, useState } from 'react';

import { LanguageSwitch } from '@bubbles/ui/components/language';
import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';
import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

const loginFailure = 'Die GitHub-Anmeldung konnte nicht gestartet werden.';
type LoginStatus = 'idle' | 'redirecting' | 'failed';

/** Start OAuth on explicit submission. Leave retry available for transport and provider errors. */
async function startGithubLogin(
  language: Language,
  failureMessage: string
): Promise<LoginStatus> {
  rememberDashboardLoginAttempt(true);
  try {
    const supabase = createDashboardBrowserSupabaseClient();
    const env = getPublicDashboardEnv();
    try {
      // Keep the registered callback URL constant. This hint contains no session data.
      document.cookie = `bv-login-lang=${language}; Path=/auth/callback; Max-Age=600; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch {
      // The unprefixed fallback can still negotiate the browser language.
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: new URL('/auth/callback', env.NEXT_PUBLIC_APP_URL).href,
      },
    });
    if (!error) return 'redirecting';
  } catch {
    // Do not write provider responses or configuration details to the browser console.
    console.error('Failed to start dashboard GitHub login.');
  }
  rememberDashboardLoginAttempt(false);
  toast.error(failureMessage);
  return 'failed';
}

/** Read one OAuth return URL in the hydrated browser, then clear it while keeping neutral feedback. */
function LoginFeedback({ status }: { status: LoginStatus }) {
  const { label } = useCopy();

  const [returnedMessage] = useState(readDashboardReturnMessage);
  useEffect(() => {
    if (!returnedMessage || (!window.location.hash && !window.location.search))
      return;
    rememberDashboardLoginAttempt(false);
    window.history.replaceState(null, '', window.location.pathname);
    toast.error(label(returnedMessage));
  }, [returnedMessage, label]);
  const message = status === 'failed' ? loginFailure : returnedMessage;
  return message ? (
    <p
      role="alert"
      className="mx-auto max-w-md rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-pretty text-destructive">
      {label(message)}
    </p>
  ) : null;
}

/** Present the private GitHub login without reading browser-only OAuth data during SSR. */
export default function LoginPage() {
  const { t, language, label } = useCopy();

  const hydrated = useHydrated();
  const [status, submit, pending] = useActionState<LoginStatus, FormData>(
    () => startGithubLogin(language, label(loginFailure)),
    'idle'
  );
  const isPending = pending || status === 'redirecting';

  return (
    <main className="relative flex min-h-dvh flex-1 items-center justify-center px-6 py-16">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <Suspense fallback={null}>
          <LanguageSwitch />
        </Suspense>
      </div>
      <div className="space-y-6 text-center">
        <div className="space-y-2">
          <p className="text-sm font-medium tracking-[0.3em] text-muted-foreground uppercase">
            Bubbles Verse
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {t('Dashboard Login')}
          </h1>
          <p className="mx-auto max-w-md text-sm text-pretty text-muted-foreground sm:text-base">
            {t('Melde dich mit GitHub an, um dein Dashboard zu öffnen.')}
          </p>
        </div>
        {hydrated && !isPending ? <LoginFeedback status={status} /> : null}
        <form action={submit}>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              t('Weiterleitung...')
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  data-icon="inline-start"
                  fill="currentColor">
                  <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-1.95c-3.2.7-3.88-1.36-3.88-1.36-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.72-1.55-2.56-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.28 1.18-3.08-.12-.29-.5-1.47.11-3.06 0 0 .97-.31 3.17 1.18a10.94 10.94 0 0 1 5.78 0c2.2-1.5 3.17-1.18 3.17-1.18.62 1.6.23 2.77.11 3.06.74.8 1.18 1.82 1.18 3.08 0 4.43-2.68 5.4-5.25 5.68.41.36.77 1.05.77 2.13v3.15c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                <span>{t('Mit GitHub anmelden')}</span>
              </>
            )}
          </Button>
        </form>
      </div>
    </main>
  );
}
