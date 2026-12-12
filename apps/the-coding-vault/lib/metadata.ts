/** Use a public HTTP(S) origin for both Vault layouts, with the established site as fallback. */
export function getVaultMetadataBase(
  value = process.env.NEXT_PUBLIC_APP_URL
): URL {
  const url = value && URL.parse(value);
  if (
    !url ||
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    return new URL('https://thecodingvault.mrbubbles-src.dev');
  }
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url;
}
