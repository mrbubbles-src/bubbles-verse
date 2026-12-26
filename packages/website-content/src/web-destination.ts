export function webDestination(raw: string, github = false) {
  if (!/^https:\/\//.test(raw) || /[\s\\]/u.test(raw)) return false;
  const url = URL.parse(raw);
  if (!url || url.protocol !== 'https:' || url.username || url.password)
    return false;
  return (
    !github ||
    (url.host === 'github.com' &&
      /^\/[\w.-]+\/[\w.-]+(?:\/|$)/.test(url.pathname))
  );
}
