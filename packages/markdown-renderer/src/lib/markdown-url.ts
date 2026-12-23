/** Accept navigable web URLs, fragment links and ordinary relative paths in stored content. */
export function isSafeMarkdownUrl(value: string, media = false): boolean {
  if (
    !value.trim() ||
    Array.from(value).some((character) => character.charCodeAt(0) < 32) ||
    value.includes('\\') ||
    value.trimStart().startsWith('//')
  )
    return false;
  try {
    const { protocol } = new URL(value, 'https://markdown.invalid/');
    return (
      protocol === 'https:' ||
      protocol === 'http:' ||
      (!media && (protocol === 'mailto:' || protocol === 'tel:'))
    );
  } catch {
    return false;
  }
}
