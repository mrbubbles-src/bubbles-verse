import type { Language } from '@/data/languages';
import type { LegalApp } from '@bubbles/footer/legal';

import Link from 'next/link';

import { legalApps } from '@bubbles/footer/legal';

import { paths } from '@/data/languages';
import { profile } from '@/data/profile';
import { AppPrivacy, Provider } from './app-privacy';
import { LegalDirectory } from './legal-directory';
import { LegalPage } from './legal-page';

type NoticeProps = { language: Language; app?: LegalApp };

export function Privacy({ language, app }: NoticeProps) {
  return (
    <LegalPage language={language} page="privacy" app={app}>
      <PrivacyNotice language={language} app={app} />
    </LegalPage>
  );
}

function Hosting({ de }: { de: boolean }) {
  const vercel = (
    <Provider href="https://vercel.com/legal/dpa">Vercel Inc.</Provider>
  );
  return (
    <section id="hosting">
      <h2>{de ? 'Beim Aufruf' : 'When you visit'}</h2>
      <p>
        {de ? (
          <>
            Für den Betrieb der veröffentlichten Seite nutze ich {vercel} in den
            USA. Dein Browser sendet beim Abruf deine IP-Adresse, die
            angeforderte Adresse, Angaben zu Browser und Sprache sowie unter
            Umständen die vorherige Seite. Hinzu kommen Zeitpunkt und
            Antwortstatus. Das ist nötig, damit die Seite bei dir ankommt, ich
            Fehler erkennen und Angriffe abwehren kann.
          </>
        ) : (
          <>
            I use {vercel} in the US to host the published site. Your browser
            sends your IP address, the requested URL, browser and language
            information and possibly the referring page. The server also
            processes the time and response status. This allows me to deliver
            the site, detect errors and prevent attacks.
          </>
        )}
      </p>
      <p>
        {de
          ? 'Technische Protokolle nutze ich nur, solange sie zur Fehlersuche oder zur Klärung eines Sicherheitsvorfalls benötigt werden. Ich erstelle keine Besucherprofile und setze keine Werbe- oder Analysedienste ein. Schriften und Symbole werden mit der Seite ausgeliefert.'
          : 'I only use technical logs for as long as needed to diagnose problems or investigate security incidents. I do not build visitor profiles or use advertising or analytics services. Fonts and icons are served with the site.'}
      </p>
    </section>
  );
}

function Images({ app, de }: { app?: LegalApp; de: boolean }) {
  if (app === 'it-counts' || app === 'teacherbuddy') return null;
  const provider = (
    <Provider href="https://cloudinary.com/privacy">Cloudinary</Provider>
  );
  return (
    <section id="bilder">
      <h2>{de ? 'Bilder' : 'Images'}</h2>
      {app === 'dashboard' && (
        <p>
          {de
            ? 'Beim Hochladen überträgt das Dashboard die Bilddatei zur Verwaltung und Auslieferung an Cloudinary. Die Datei bleibt dort bis zur Löschung gespeichert. Das Zurückziehen einer Veröffentlichung löscht die Bilddatei nicht.'
            : 'When you upload an image, the dashboard sends it to Cloudinary for storage and delivery. The file remains there until deleted. Withdrawing a publication does not delete the file.'}
        </p>
      )}
      <p>
        {de ? (
          <>
            Einige Bilder lade ich über das Auslieferungsnetz von {provider}.
            Beim Abruf dieser Bilder erhält der Dienst deine IP-Adresse, die
            Bildadresse und technische Anfragedaten wie Browser und Zeitpunkt.
            Das hilft mir, Bilder schnell und in passender Größe anzuzeigen.
            Technische Protokolle dienen der Auslieferung, Fehleranalyse und
            Sicherheit.
          </>
        ) : (
          <>
            Some images are served through {provider}’s delivery network. When
            your browser requests one, the service receives your IP address, the
            image URL and technical details such as the browser and time. This
            helps me display images quickly at a suitable size. Technical logs
            support delivery, troubleshooting and security.
          </>
        )}
      </p>
    </section>
  );
}

function Contact({ de }: { de: boolean }) {
  const apple = (
    <Provider
      href={
        de
          ? 'https://www.apple.com/de/legal/privacy/de-ww/'
          : 'https://www.apple.com/legal/privacy/en-ww/'
      }>
      Apple iCloud Mail
    </Provider>
  );
  return (
    <section id="anfragen">
      <h2>{de ? 'Wenn du mir schreibst' : 'When you contact me'}</h2>
      <p>
        {de ? (
          <>
            Der E-Mail-Link öffnet dein Mailprogramm. Erst wenn du die Nachricht
            abschickst, erhalte ich über {apple} deine Adresse, die Nachricht
            und mitgesendete Angaben. Bei einem Anruf kann ich deine Rufnummer
            sehen. Ich nutze die Angaben, um dir zu antworten, und lösche sie,
            wenn deine Anfrage erledigt ist und ich sie für Rückfragen oder
            gesetzliche Aufbewahrungspflichten nicht mehr brauche.
          </>
        ) : (
          <>
            An email link opens your email app. Only when you send the message
            do I receive your email address, message and any details you include
            via {apple}. If you call, I may see your phone number. I use this
            information to reply and delete it once the enquiry is resolved and
            it is no longer needed for follow-up questions or legal retention
            requirements.
          </>
        )}
      </p>
      <p>
        {de
          ? 'Für externe Links, etwa zu GitHub oder LinkedIn, gilt die Datenschutzerklärung der verlinkten Seite, sobald du ihr folgst.'
          : 'When you follow an external link, for example to GitHub or LinkedIn, the destination site’s privacy notice applies.'}
      </p>
    </section>
  );
}

function Rights({ de }: { de: boolean }) {
  const authority = <Provider href="https://www.ldi.nrw.de/">LDI NRW</Provider>;
  return (
    <>
      <section id="grundlagen">
        <h2>
          {de
            ? 'Rechtsgrundlagen und Datenübermittlung'
            : 'Legal bases and data transfers'}
        </h2>
        <p>
          {de
            ? 'Meine berechtigten Interessen sind der sichere, zuverlässige Betrieb, die Bereitstellung der von dir genutzten Funktionen und die Beantwortung deiner Anfragen (Art. 6 Abs. 1 lit. f DSGVO). Soweit eine gesetzliche Aufbewahrungspflicht besteht, gilt Art. 6 Abs. 1 lit. c DSGVO. Auf deinem Gerät speichere oder lese ich technisch erforderliche Angaben für die von dir ausdrücklich gewünschten Funktionen (§ 25 Abs. 2 Nr. 2 TDDDG).'
            : 'My legitimate interests are operating the site securely and reliably, providing the features you use and answering enquiries (Art. 6(1)(f) GDPR). Where I have a legal duty to retain data, Art. 6(1)(c) GDPR applies. I store or access information on your device where strictly necessary to provide features you explicitly request (section 25(2) no. 2 TDDDG).'}
        </p>
        <p>
          {de
            ? 'Die genannten Anbieter können Daten auch außerhalb des Europäischen Wirtschaftsraums verarbeiten, insbesondere in den USA. Je nach Empfänger stützt sich die Übermittlung auf einen geltenden Angemessenheitsbeschluss der EU-Kommission oder auf EU-Standardvertragsklauseln mit ergänzenden Schutzmaßnahmen, soweit erforderlich. Informationen und eine Kopie der einschlägigen Garantien kannst du bei mir anfordern.'
            : 'The providers above may process data outside the European Economic Area, particularly in the United States. Depending on the recipient, transfers rely on an applicable EU adequacy decision or EU standard contractual clauses with additional safeguards where necessary. You can contact me for details and a copy of the relevant safeguards.'}
        </p>
      </section>
      <section id="rechte">
        <h2>{de ? 'Deine Rechte' : 'Your rights'}</h2>
        <p>
          {de
            ? 'Du kannst Auskunft und Berichtigung verlangen. Je nach Voraussetzung kannst du Daten löschen, die Verarbeitung einschränken oder Daten übertragen lassen. Es findet keine automatisierte Entscheidung über dich mit rechtlicher oder vergleichbarer Wirkung statt.'
            : 'You can request access and correction. Depending on the circumstances, you may also request erasure, restriction or data portability. There is no automated decision-making about you with legal or similarly significant effects.'}
        </p>
        <h3>{de ? 'Dein Widerspruchsrecht' : 'Your right to object'}</h3>
        <p>
          {de
            ? 'Du kannst einer Verarbeitung aufgrund berechtigter Interessen jederzeit aus Gründen widersprechen, die sich aus deiner besonderen Situation ergeben (Art. 21 DSGVO). Ich stelle die Verarbeitung dann ein, sofern ich keine überwiegenden zwingenden Gründe nachweisen kann oder die Daten für Rechtsansprüche benötige.'
            : 'You may object at any time to processing based on legitimate interests for reasons relating to your particular situation (Art. 21 GDPR). I will stop unless I can demonstrate compelling overriding grounds or need the data for legal claims.'}
        </p>
        <p>
          {de ? 'Schreib mir dazu an ' : 'Contact me at '}
          <a href={'mailto:' + profile.email}>{profile.email}</a>
          {de ? (
            <>
              . Du kannst dich auch bei einer Datenschutzaufsichtsbehörde
              beschweren, zum Beispiel bei der {authority}.
            </>
          ) : (
            <>
              . You can also lodge a complaint with a data protection authority,
              for example {authority}.
            </>
          )}
        </p>
      </section>
    </>
  );
}

export function PrivacyNotice({ language, app }: NoticeProps) {
  const de = language === 'de';
  const title = app ? legalApps[app] : de ? 'diese Website' : 'this website';
  return (
    <div className="legal-columns">
      <article className="legal-copy">
        <section id="verantwortung">
          <h2>{de ? 'Wer ist verantwortlich?' : 'Who is responsible?'}</h2>
          <p>
            {de ? (
              <>
                Ich bin {profile.name} und betreibe {title}. Meine Anschrift und
                Telefonnummer stehen im{' '}
              </>
            ) : (
              <>
                I’m {profile.name} and I run {title}. You can find my address
                and phone number in the{' '}
              </>
            )}
            <Link href={paths[language].imprint}>
              {de ? 'Impressum' : 'legal notice'}
            </Link>
            .{' '}
            {de
              ? 'Per E-Mail erreichst du mich unter '
              : 'You can email me at '}
            <a href={'mailto:' + profile.email}>{profile.email}</a>.
          </p>
        </section>
        <section id="nutzung">
          <h2>
            {app
              ? legalApps[app]
              : de
                ? 'Sprache und Darstellung'
                : 'Language and appearance'}
          </h2>
          <AppPrivacy app={app} language={language} />
        </section>
        <Hosting de={de} />
        <Images de={de} app={app} />
        <Contact de={de} />
        <Rights de={de} />
      </article>
      <aside className="legal-aside">
        <nav className="legal-index" aria-labelledby="topics">
          <h2 id="topics">{de ? 'Auf dieser Seite' : 'On this page'}</h2>
          <ul>
            <li>
              <a href="#nutzung">
                {app ? legalApps[app] : de ? 'Einstellungen' : 'Preferences'}
              </a>
            </li>
            <li>
              <a href="#hosting">Hosting</a>
            </li>
            <li>
              <a href="#anfragen">{de ? 'Kontakt' : 'Contact'}</a>
            </li>
            <li>
              <a href="#grundlagen">
                {de ? 'Rechtsgrundlagen' : 'Legal bases'}
              </a>
            </li>
            <li>
              <a href="#rechte">{de ? 'Deine Rechte' : 'Your rights'}</a>
            </li>
          </ul>
        </nav>
        <LegalDirectory language={language} current={app ?? 'website'} />
      </aside>
    </div>
  );
}
