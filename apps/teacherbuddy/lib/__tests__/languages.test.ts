import { guidesByLanguage } from '@/lib/page-info';
import { localizedSidebar } from '@/lib/sidebar';
import { metadataFor, pages } from '@/lib/social';
import { loadPersistedState, saveClasses } from '@/lib/storage';

import { describe, expect, it } from 'vitest';

import messages from '@/i18n/de.json';

describe('TeacherBuddy languages', () => {
  it('links every guide and page preview to the selected language', () => {
    for (const language of ['de', 'en'] as const) {
      const links = localizedSidebar[language].sections.flatMap((section) =>
        section.items.map((item) => item.href)
      );
      for (const page of guidesByLanguage[language]) {
        const key = page.path.slice(1) as keyof typeof pages;
        const path = '/' + language + (page.path === '/' ? '' : page.path);
        expect(links).toContain(path);
        expect(metadataFor(key, language).alternates.canonical).toBe(path);
        if (language === 'de') {
          const original = guidesByLanguage.en.find(
            (guide) => guide.id === page.id
          )!;
          expect(page.description).not.toBe(original.description);
        }
      }
    }
  });
  it('only uses the language when creating the first class', () => {
    localStorage.clear();
    const first = loadPersistedState('Klasse').classes;
    expect(first[0]?.name).toBe('Klasse 1');
    saveClasses(first);
    expect(loadPersistedState('Class').classes).toEqual(first);
    localStorage.clear();
  });
  it('retains the placeholders in each translation', () => {
    const args = (text: string) => [...new Set(text.match(/\{\d+\}/g))].sort();
    for (const [key, value] of Object.entries(messages))
      expect(args(value), key).toEqual(args(key));
  });
});
