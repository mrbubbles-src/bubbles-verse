import type { Language } from '@/data/languages';

import { LegalDirectory } from './legal-directory';
import { LegalPage } from './legal-page';

/** The postal address is independent of the editable location on the portrait. */
export function Imprint({ language }: { language: Language }) {
  const de = language === 'de';
  return (
    <LegalPage language={language} page="imprint">
      <div className="legal-columns">
        <article className="legal-copy">
          <h2>
            {de
              ? 'Anbieter und redaktionell verantwortlich'
              : 'Provider and person responsible for content'}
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
            <a href="mailto:contact@mrbubbles-src.dev">
              contact@mrbubbles-src.dev
            </a>
            <br />
            <a href="tel:+491727284635">+49 172 7284635</a>
          </address>
          <h2>{de ? 'Über das Bubbles-Verse' : 'About Bubbles-Verse'}</h2>
          <p>
            {de
              ? 'Das Bubbles-Verse ist mein privates, nicht kommerzielles Projekt. Manche Apps sind frei zugänglich, andere nutze ich selbst oder teile sie auf Einladung.'
              : 'Bubbles-Verse is my personal, non-commercial project. Some apps are public, others are for my own use or shared by invitation.'}
          </p>
          <p>
            {de
              ? 'Wähle die jeweilige App aus, um ihre Datenschutzhinweise zu lesen.'
              : 'Select an app to read its privacy notice.'}
          </p>
        </article>
        <LegalDirectory language={language} />
      </div>
    </LegalPage>
  );
}
