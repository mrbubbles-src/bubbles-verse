import type { NextRequest } from 'next/server';

import { redirectToLanguage } from '@bubbles/ui/lib/language-routing';

export function proxy(request: NextRequest) {
  return redirectToLanguage(request);
}

export const config = {
  matcher: [
    '/',
    '/breakout-rooms',
    '/generator',
    '/play',
    '/projects',
    '/quizzes',
    '/students',
  ],
};
