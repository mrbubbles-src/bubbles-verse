import { metadataFor } from '@/lib/social';
import { XP_TIERS } from '@/lib/xp';

import { expect, it } from 'vitest';

import { GET } from '@/app/[lang]/index.md/route';

it.each(['de', 'en'] as const)(
  'explains XP in %s without linking to personal activity',
  async (lang) => {
    const path = '/' + lang + '/index.md';
    expect(metadataFor('', lang).alternates.types?.['text/markdown']).toBe(
      path
    );
    expect(metadataFor('history', lang).alternates.types).toBeUndefined();
    const response = await GET(
      new Request('https://test.example' + path + '?minutes=9999'),
      { params: Promise.resolve({ lang }) }
    );
    const doc = await response.text();
    expect(response.headers.get('content-language')).toBe(lang);
    expect(doc).toContain(lang === 'de' ? 'So sammelst du XP' : 'How XP Works');
    expect(doc).toContain('/' + lang + '/about)');
    for (const tier of XP_TIERS) {
      expect(doc).toContain(`${tier.minimumMinutes}+ min → ${tier.xp} XP`);
    }
    expect(doc).not.toMatch(/9999|\/(history|log|level-up)/);
  }
);
