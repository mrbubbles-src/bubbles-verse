export type ApplicationStage = 'development' | 'production';

/** Only the local development server and the real Vercel Production target have
 * a data namespace. Preview, test, local builds and ambiguous targets stay off.
 * Supply the server process environment, never request headers or route params.
 */
export function applicationStage(
  env: Readonly<Record<string, string | undefined>>
): ApplicationStage | null {
  if (
    env.NODE_ENV === 'development' &&
    !env.VERCEL &&
    !env.VERCEL_ENV &&
    !env.VERCEL_TARGET_ENV &&
    !env.VERCEL_URL
  )
    return 'development';
  if (
    env.NODE_ENV === 'production' &&
    env.VERCEL === '1' &&
    env.VERCEL_ENV === 'production' &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === 'production')
  )
    return 'production';
  return null;
}
