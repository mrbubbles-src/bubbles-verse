import { usageFormats } from '@/lib/ai-usage/history';

import { describe, expect, it } from 'vitest';

import en from '@/i18n/en.json';
import { publicationMessage } from '@/i18n/publication';

describe('Dashboard language', () => {
  it('retains all formatting slots in the English copy', () => {
    const slots = (s: string) => s.match(/\{\d+\}/g)?.sort() ?? [];
    for (const [source, translation] of Object.entries(en)) {
      expect(translation.trim(), source).not.toBe('');
      expect(slots(translation), source).toEqual(slots(source));
    }
  });
  it('only translates the surrounding validation message, preserving user content', () => {
    const text =
      'Löse zuerst die Verknüpfung in „Projekte“ und veröffentliche das Projekt erneut.';
    expect(publicationMessage(text, 'en')).toBe(
      'Remove the link in “Projekte” first and publish the project again.'
    );
    expect(publicationMessage(text, 'de')).toBe(text);
    expect(
      publicationMessage(
        'Ergänze Titel und Beschreibung für Rolle 2 auf Deutsch.',
        'en'
      )
    ).toBe('Add a title and description in German for role 2.');
    expect(
      publicationMessage('Bitte prüfe den Kurztext auf Englisch.', 'en')
    ).toBe('Check the short description in English.');
  });
  it('shows identical values with local decimal separators', () => {
    expect(usageFormats.en.formatCost(1023400000)).toEqual('$1.0234');
    expect(usageFormats.de.formatCost(1023400000)).toEqual('1,0234 $');
    expect(usageFormats.en.formatTokens(1234)).toBe('1,234');
    expect(usageFormats.de.formatTokens(1234)).toBe('1.234');
  });
});
