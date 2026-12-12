import { reportErrorToDiscord } from '@/lib/error';

import { NextResponse } from 'next/server';

import { z } from 'zod';

const report = z.strictObject({
  digest: z
    .string()
    .regex(/^\d{1,20}$/)
    .optional(),
});

/** Accept explicit local reports without forwarding browser-controlled messages or traces. */
export async function POST(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin')
    return NextResponse.json({ success: false }, { status: 403 });
  if (
    req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !==
    'application/json'
  ) {
    return NextResponse.json({ success: false }, { status: 415 });
  }
  const input = report.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ success: false }, { status: 400 });

  const success = await reportErrorToDiscord(input.data.digest);
  return NextResponse.json({ success }, { status: success ? 200 : 503 });
}
