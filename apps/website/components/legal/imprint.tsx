import type { Language } from '@/data/languages';

import Link from 'next/link';

import { paths } from '@/data/languages';
import { LegalPage } from './legal-page';

/** Shows the provider and editorial contact confirmed for the local preview. */
export function Imprint({ language }: { language: Language }) {
  const de = language === 'de';
  return (
    <LegalPage language={language} page="imprint">
      <h1>{de ? 'Impressum' : 'Legal notice'}</h1>
      <h2>
        {de
          ? 'Anbieter und redaktionell verantwortlich'
          : 'Provider and person responsible for editorial content'}
      </h2>
      <address>
        Manuel Fahrenholz
        <br />
        Am Maarhof 28
        <br />
        51145 Köln
        <br />
        {de ? 'Deutschland' : 'Germany'}
      </address>
      <h2>{de ? 'Kontakt' : 'Contact'}</h2>
      <address>
        <a href="mailto:contact@mrbubbles-src.dev">contact@mrbubbles-src.dev</a>
        <br />
        <a href="tel:+491727284635">+49 172 7284635</a>
      </address>
      <h2>{de ? 'Datenschutz' : 'Privacy'}</h2>
      <p>
        {de
          ? 'Wie ich mit deinen Daten umgehe, steht in den '
          : 'For details on how I handle your data, see my '}
        <Link href={paths[language].privacy}>
          {de ? 'Datenschutzhinweisen' : 'privacy notice'}
        </Link>
        .
      </p>
    </LegalPage>
  );
}
