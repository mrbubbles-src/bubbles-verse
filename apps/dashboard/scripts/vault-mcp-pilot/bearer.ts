import { createHash, timingSafeEqual } from 'node:crypto';

import type { PilotStore } from './notes';

/** Match one random, short-lived test token. Only the digest reaches startup. */
export function pilotAuthenticator(digest: string, store: PilotStore) {
  if (!/^[0-9a-f]{64}$/.test(digest)) throw new Error('Invalid pilot digest.');
  const expected = Buffer.from(digest, 'hex');
  return async (request: Request) => {
    const header = request.headers.get('authorization');
    const token = header?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
    if (!token) return null;
    const actual = createHash('sha256').update(token).digest();
    return timingSafeEqual(actual, expected) ? store : null;
  };
}
