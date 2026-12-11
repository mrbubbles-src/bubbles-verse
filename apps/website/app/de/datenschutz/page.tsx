import type { Metadata } from 'next';

import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Datenschutz · Manuel Fahrenholz',
  robots: { index: false },
};

/** Describes the current website features while deployment details remain open. */
export default function PrivacyPage() {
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
        Kontaktdaten findest du im <Link href="/de/impressum">Impressum</Link>.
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
        beschweren, etwa bei der <a href="https://www.ldi.nrw.de/">LDI NRW</a>.
      </p>
    </>
  );
}
