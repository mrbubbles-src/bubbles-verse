import { NextRequest, NextResponse } from 'next/server';

import { redirectToLanguage } from '@bubbles/ui/lib/language-routing';
import {
  isLanguage,
  localPath,
  withoutLanguage,
} from '@bubbles/ui/lib/languages';

import { verifyJWT } from './lib/auth';

export async function proxy(req: NextRequest) {
  const language = req.nextUrl.pathname.split('/')[1];
  if (!isLanguage(language)) return redirectToLanguage(req);
  const path = withoutLanguage(req.nextUrl.pathname);
  const token = req.cookies.get('token')?.value;
  const user = token ? await verifyJWT(token).catch(() => null) : null;
  const login = path === '/admin/login';
  if ((login && !user) || (!login && user)) return NextResponse.next();
  const target = req.nextUrl.clone();
  target.pathname = localPath(
    language,
    login ? '/admin/dashboard' : '/admin/login'
  );
  target.search = '';
  return NextResponse.redirect(target);
}
export const config = {
  matcher: [
    '/',
    '/admin/:path*',
    '/vault/:path*',
    '/de/admin/:path*',
    '/en/admin/:path*',
  ],
};
