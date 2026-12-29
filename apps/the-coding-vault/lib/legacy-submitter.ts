import type { IJWT } from '@/types/types';

import { eq } from 'drizzle-orm';

import { users } from '@/drizzle/db/schema';
import { canSubmitEntry } from './roles';
import {
  isAuthFallbackEnabled,
  isDatabaseFallbackEnabled,
} from './runtime-fallbacks';

/** Recheck the legacy account before disclosing editor options or accepting a write. */
export async function currentSubmitter(user: IJWT) {
  if (
    isDatabaseFallbackEnabled ||
    isAuthFallbackEnabled ||
    !canSubmitEntry(user.role)
  )
    return null;
  const { db } = await import('@/drizzle/db');
  const [current] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, user.id));
  return current?.role === user.role ? user : null;
}
