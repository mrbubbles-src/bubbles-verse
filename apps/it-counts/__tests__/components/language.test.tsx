import { LEVEL_DEFINITIONS } from '@/lib/levels';
import { MESSAGE_LIBRARY } from '@/lib/messages';
import { catalog, metadataFor, pages } from '@/lib/social';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { BottomNav } from '@/components/global/bottom-nav';
import { copy } from '@/i18n/copy';

it('keeps German links on the same origin and localizes the control names', () => {
  render(
    <LanguageProvider language="de">
      <BottomNav />
    </LanguageProvider>
  );
  expect(screen.getByText('Verlauf').closest('a')).toHaveAttribute(
    'href',
    '/de/history'
  );
  expect(
    screen.getByRole('button', { name: 'Bewegung eintragen' })
  ).toBeInTheDocument();
});

it('translates all level hints, encouragement and public descriptions', () => {
  for (const text of [
    ...Object.values(MESSAGE_LIBRARY).flat(),
    ...LEVEL_DEFINITIONS.flatMap((level) => [
      ...level.requirements,
      ...level.unlockedAbilities,
    ]),
  ]) {
    expect(copy.de.label(text)).not.toEqual(text);
    expect(copy.en.label(text)).toEqual(text);
  }
  for (const key of Object.keys(pages) as (keyof typeof pages)[]) {
    expect(catalog.de[key].description).not.toEqual(
      catalog.en[key].description
    );
    expect(metadataFor(key, 'de').openGraph?.locale).toEqual('de_DE');
  }
});
