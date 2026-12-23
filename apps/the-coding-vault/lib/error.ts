/** Send a fixed incident notice to the configured Vault channel. Return false on delivery failure. */
export async function reportErrorToDiscord(digest?: string): Promise<boolean> {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return false;
  const reference = digest ? ` Fehlernummer ${digest}.` : '';
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      body: JSON.stringify({
        content: `The Coding Vault konnte eine öffentliche Seite nicht laden.${reference}`,
        allowed_mentions: { parse: [] },
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
