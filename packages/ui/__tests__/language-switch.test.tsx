import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import Earth from '../src/assets/earth.svg';
import { LanguageSwitch } from '../src/components/language';
import { LanguageProvider } from '../src/components/language-provider';

vi.mock('next/navigation', () => ({ usePathname: () => '/de/posts/topic' }));

it.each([
  ['en', 'de', 'Auf Deutsch wechseln'],
  ['de', 'en', 'Switch to English'],
] as const)(
  'shows the shared Earth icon and the target route from %s',
  (from, to, label) => {
    render(
      <LanguageProvider language={from}>
        <LanguageSwitch query={{ page: '2' }} />
      </LanguageProvider>
    );
    const link = screen.getByRole('link', { name: label });
    expect(link).toHaveAttribute('href', '/' + to + '/posts/topic?page=2');
    expect(link).toHaveAttribute('hreflang', to);
    expect(link).toHaveTextContent(to.toUpperCase());
    expect(within(link).getByAltText('')).toHaveAttribute(
      'src',
      typeof Earth === 'string' ? Earth : Earth.src
    );
  }
);
