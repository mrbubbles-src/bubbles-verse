/** Use the bundled Latin font. Keep control characters, pictographs and links to remote glyph providers out of image rendering. */
export function localCopy(value: string) {
  return value
    .normalize('NFC')
    .replace(
      /[^\u0020-\u007e\u00a0-\u00ff\u0152\u0153\u1e9e\u2010-\u2026]/gu,
      ' '
    )
    .replace(/\s+/gu, ' ')
    .trim();
}

/** A conservative width estimate in em for the heavy Montserrat face. */
function advances(value: string) {
  let total = 0;
  for (const char of value) {
    if ("il.,!:;I|/' ".includes(char)) total += 0.32;
    else if ('MW@wm%'.includes(char)) total += 1;
    else if (/[A-ZÄÖÜ]/.test(char)) total += 0.78;
    else total += 0.63;
  }
  return total;
}

/** Avoid an orphan line or clipped text on long published article titles. */
export function headline(input: string, fallback: string) {
  const title = localCopy(input) || fallback;
  for (const size of [86, 74, 64, 55, 48]) {
    const lines: string[] = [];
    let line = '';
    for (const word of title.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (advances(next) * size <= 610) line = next;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
    if (
      lines.length <= (size > 64 ? 2 : 3) &&
      lines.every((l) => advances(l) * size <= 610)
    )
      return { size, lines };
  }
  return { size: 48, lines: excerpt(title, 3, 12) };
}

/** Wrap before rendering. If the last word alone is too long, retain a readable prefix. */
export function excerpt(value: string, count = 2, width = 21) {
  let text = localCopy(value);
  const lines: string[] = [];
  // Balance short captions, leaving room for the mascot on the right.
  if (count === 2 && text.length <= 135 && advances(text) > width) {
    let best = Infinity;
    let split = 0;
    for (let i = text.indexOf(' '); i > 0; i = text.indexOf(' ', i + 1)) {
      const first = advances(text.slice(0, i));
      const last = advances(text.slice(i + 1));
      if (Math.max(first, last) <= width && Math.abs(first - last) < best) {
        best = Math.abs(first - last);
        split = i;
      }
    }
    if (split) return [text.slice(0, split), text.slice(split + 1)];
  }
  while (lines.length < count && text) {
    let n = 0;
    while (n < text.length && advances(text.slice(0, n + 1)) <= width) n++;
    const overflow = n < text.length;
    const space = text.lastIndexOf(' ', n);
    if (overflow && space > Math.floor(n / 2)) n = space;
    if (overflow && lines.length === count - 1) {
      while (n && advances(text.slice(0, n)) + 1 > width) n--;
      lines.push(text.slice(0, n).replace(/[.,;: ]+$/, '') + '…');
      break;
    }
    lines.push(text.slice(0, n).trimEnd());
    text = text.slice(n).trimStart();
  }
  return lines;
}
