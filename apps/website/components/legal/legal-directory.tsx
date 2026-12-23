import type { Language } from '@/data/languages';
import type { LegalApp } from '@bubbles/footer/legal';

import Link from 'next/link';

import { isLegalApp, legalApps, privacyPath } from '@bubbles/footer/legal';
import { ArrowRight } from 'lucide-react';

/** The notice directory doubles as the explicit scope of the common legal notice. */
export function LegalDirectory({
  language,
  current,
}: {
  language: Language;
  current?: LegalApp | 'website';
}) {
  const de = language === 'de';
  return (
    <nav className="legal-directory" aria-labelledby="app-notices">
      <h2 id="app-notices">
        {current
          ? de
            ? 'Weitere Datenschutzhinweise'
            : 'Other privacy notices'
          : de
            ? 'Für diese Seiten gilt das Impressum'
            : 'This legal notice covers'}
      </h2>
      <ul>
        {current !== 'website' && (
          <li>
            <Link href={privacyPath(language)}>
              mrbubbles-src.dev <ArrowRight aria-hidden />
            </Link>
          </li>
        )}
        {Object.keys(legalApps)
          .filter(isLegalApp)
          .filter((app) => app !== current)
          .map((app) => (
            <li key={app}>
              <Link href={privacyPath(language, app)}>
                {legalApps[app]} <ArrowRight aria-hidden />
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}
