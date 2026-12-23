// FALLBACK(no-db): These helpers mark the temporary no-database integration
// path so we can remove it quickly once the real infrastructure is running.

const noDbFallbackSetting =
  process.env.THE_CODING_VAULT_ENABLE_NO_DB_FALLBACK ?? 'true';

// Dashboard-managed publications are read-only. Keep the legacy account,
// registration and write endpoints closed even if an old flag was left in place.
export const dashboardVaultEnabled = process.env.VAULT_CONTENT_ENABLED === '1';
export const isDatabaseFallbackEnabled =
  dashboardVaultEnabled || noDbFallbackSetting !== 'false';
export const isAuthFallbackEnabled =
  isDatabaseFallbackEnabled || !process.env.JWT_SECRET;

export function logFallback(context: string, message: string) {
  console.warn(`[FALLBACK] ${context}: ${message}`);
}
