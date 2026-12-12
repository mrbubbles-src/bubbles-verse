import type { Language } from '@/data/languages';

import Link from 'next/link';

import { paths } from '@/data/languages';
import { LegalPage } from './legal-page';

/** Describes the current website features while deployment details remain open. */
export function Privacy({ language }: { language: Language }) {
  return (
    <LegalPage language={language} page="privacy">
      {language === 'en' ? <EnglishNotice /> : <GermanNotice />}
    </LegalPage>
  );
}

/** Keeps the existing German draft as the source for the translated notice. */
export function GermanNotice() {
  return (
    <>
      <h1>Datenschutz</h1>
      <p className="draft">
        Entwurf für die lokale Vorschau. Die Angaben zum Hosting, zu
        Rechtsgrundlagen und Speicherfristen sind noch offen.
      </p>
      <h2>Wer ist verantwortlich?</h2>
      <p>
        Verantwortlich für diese Website ist Manuel Fahrenholz. Meine
        Kontaktdaten findest du im{' '}
        <Link href={paths.de.imprint}>Impressum</Link>.
      </p>
      <h2>Beim Aufruf der Website</h2>
      <p>
        Dein Browser übermittelt an den Webserver unter anderem deine IP-Adresse
        und die angeforderte Seite. So kann der Server die Seite an deinen
        Browser ausliefern. Bilder, Schriftarten und Symbole liefert diese
        Website selbst aus. Die Seite bindet keine Analyse- oder Werbedienste
        ein.
      </p>
      <h2>Helle und dunkle Ansicht</h2>
      <p>
        Wenn du die Ansicht umschaltest, merkt sich dein Browser deine Wahl im
        lokalen Speicher unter <code>website-theme</code>. Beim nächsten Besuch
        erscheint wieder die von dir gewählte Ansicht. Du kannst sie jederzeit
        ändern oder den Eintrag über die Websitedaten deines Browsers entfernen.
      </p>
      <h2>Kontakt</h2>
      <p>
        Der E-Mail-Link öffnet dein E-Mail-Programm. Erst wenn du eine Nachricht
        abschickst, erhalte ich deine E-Mail-Adresse, den Inhalt deiner
        Nachricht und die weiteren Angaben, die du mitsendest. Ich nutze sie, um
        deine Anfrage zu bearbeiten.
      </p>
      <h2>Externe Links</h2>
      <p>
        GitHub, LinkedIn und die verlinkten Projekte sind über gewöhnliche Links
        erreichbar. Wenn du ihnen folgst, gelten die Datenschutzhinweise der
        jeweiligen Zielseite.
      </p>
      <h2>Deine Rechte</h2>
      <p>
        Du kannst dich für Auskunft, Berichtigung, Löschung, Einschränkung der
        Verarbeitung, Datenübertragbarkeit oder Widerspruch an{' '}
        <a href="mailto:contact@mrbubbles-src.dev">contact@mrbubbles-src.dev</a>{' '}
        wenden. Welche Rechte im Einzelfall gelten, hängt von der Verarbeitung
        ab. Du kannst dich auch bei einer Datenschutzaufsichtsbehörde
        beschweren, etwa bei der{' '}
        <a
          href="https://www.ldi.nrw.de/"
          target="_blank"
          rel="noopener noreferrer">
          LDI NRW
        </a>
        .
      </p>
    </>
  );
}

/** Translates the preview without resolving open deployment or legal questions. */
function EnglishNotice() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="draft">
        Draft for the local preview. Hosting details, legal bases and retention
        periods are still open.
      </p>
      <h2>Who is responsible?</h2>
      <p>
        Manuel Fahrenholz is responsible for this website. You can find my
        contact details in the <Link href={paths.en.imprint}>legal notice</Link>
        .
      </p>
      <h2>When you visit this website</h2>
      <p>
        Your browser sends the web server information including your IP address
        and the page you requested. This allows the server to deliver the page
        to your browser. This website serves its own images, fonts and icons. It
        uses no analytics or advertising services.
      </p>
      <h2>Light and dark modes</h2>
      <p>
        When you change the theme, your browser saves your choice in local
        storage under <code>website-theme</code>. Your choice is applied on your
        next visit. You can change it at any time or remove the entry in your
        browser’s site data settings.
      </p>
      <h2>Contact</h2>
      <p>
        The email link opens your email app. I receive your email address, the
        content of your message and any other information you include only when
        you send it. I use these details to handle your enquiry.
      </p>
      <h2>External links</h2>
      <p>
        GitHub, LinkedIn and the projects are accessible via regular links. If
        you follow a link, the privacy notice of the destination site applies.
      </p>
      <h2>Your rights</h2>
      <p>
        You can contact me at{' '}
        <a href="mailto:contact@mrbubbles-src.dev">contact@mrbubbles-src.dev</a>{' '}
        about access, rectification, erasure, restriction of processing, data
        portability or objection. Which rights apply depends on how your data is
        processed. You can also lodge a complaint with a data protection
        authority, such as{' '}
        <a
          href="https://www.ldi.nrw.de/"
          target="_blank"
          rel="noopener noreferrer">
          LDI NRW
        </a>
        .
      </p>
    </>
  );
}
