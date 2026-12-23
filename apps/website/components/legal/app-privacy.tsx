import type { Language } from '@/data/languages';
import type { LegalApp } from '@bubbles/footer/legal';
import type { ReactNode } from 'react';

/** All provider references are ordinary links. Reading the notice never loads provider widgets. */
export function Provider({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function TeacherBuddy({ de }: { de: boolean }) {
  return (
    <p>
      {de
        ? 'Klassen, Namen, Gruppen, Projekte, Quizze und Timer bleiben im lokalen Speicher dieses Browserprofils. Dort merkt sich TeacherBuddy auch, ob du den Hinweis zur Speicherung geschlossen hast. Es gibt keinen Abgleich mit einem Klassenkonto. Nutze bei geteilten Geräten möglichst Kürzel. Andere Personen mit demselben Browserprofil können die Daten ebenfalls sehen.'
        : 'Classes, names, groups, projects, quizzes and timers stay in this browser profile’s local storage. TeacherBuddy also remembers whether you dismissed the storage notice. It does not sync these records to a class account. On shared devices, consider using initials. Anyone using the same browser profile can see the data.'}
    </p>
  );
}

function ItCounts({ de }: { de: boolean }) {
  return (
    <p>
      {de
        ? 'Deine Einträge, dein Level und deine Einstellungen bleiben im lokalen Speicher dieses Browserprofils. Es gibt keinen automatischen Abgleich zwischen Geräten. Für den Offline-Zugriff kann ein Service Worker aufgerufene Seiten, Symbole und Logos im Browser zwischenspeichern. Der Browser kann diese Kopien ersetzen oder löschen.'
        : 'Your entries, level and settings stay in this browser profile’s local storage. They do not automatically sync across devices. A service worker can cache visited pages, icons and logos in your browser for offline access. Your browser can replace or remove these copies.'}
    </p>
  );
}

function Vault({ de }: { de: boolean }) {
  return (
    <>
      <p>
        {de
          ? 'Öffentliche Beiträge kannst du ohne Konto lesen. Der Server lädt veröffentlichte Texte und freigegebene Autorenangaben aus der Datenbank. Wenn ein Artikel externe Bilder oder eingebettete Inhalte enthält, kann dein Browser beim Laden eine direkte Verbindung zum jeweiligen Anbieter herstellen. Dabei erhält er insbesondere deine IP-Adresse, die angeforderte Adresse und gegebenenfalls die Herkunftsseite.'
          : 'You can read public articles without an account. The server retrieves published text and public author details from the database. Articles with external images or embedded content may connect your browser directly to the provider when loaded. The provider then receives your IP address, the requested URL and potentially the referring site.'}
      </p>
      <p>
        {de ? (
          <>
            Wenn du einen Ladefehler meldest, kann der Server eine feste Meldung
            mit einer technischen Fehlernummer an{' '}
            <Provider href="https://discord.com/privacy">Discord</Provider>{' '}
            senden. Das hilft mir bei der Fehlersuche. Die Meldung enthält weder
            den Inhalt der Seite noch deine IP-Adresse. Ich benötige die Nummer
            nur bis zur Klärung des Fehlers.
          </>
        ) : (
          <>
            If you report a loading error, the server can send a fixed message
            with a diagnostic number to{' '}
            <Provider href="https://discord.com/privacy">Discord</Provider> to
            help me fix it. The message includes neither the page contents nor
            your IP address. I only need the reference until the issue is
            resolved.
          </>
        )}
      </p>
    </>
  );
}

function Dashboard({ de }: { de: boolean }) {
  const github = (
    <Provider href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
      GitHub
    </Provider>
  );
  const supabase = (
    <Provider href="https://supabase.com/privacy">Supabase</Provider>
  );
  const openai = (
    <Provider href="https://developers.openai.com/api/docs/guides/your-data">
      OpenAI
    </Provider>
  );
  return (
    <>
      <p>
        {de ? (
          <>
            Das Dashboard ist zugangsbeschränkt. Wenn du dich über {github}{' '}
            anmeldest, verarbeitet {supabase} dafür Konto- und Profildaten wie
            deine GitHub-ID, deinen Nutzernamen und deine E-Mail-Adresse. Ich
            prüfe deine Identität, die aktive Sitzung und deine Berechtigungen.
            Die Anmeldung allein schaltet keinen Zugang frei.
          </>
        ) : (
          <>
            Access is restricted. When you sign in with {github}, {supabase}{' '}
            handles account and profile details such as your GitHub ID, username
            and email address. I check your identity, active session and
            permissions. Signing in alone does not grant access.
          </>
        )}
      </p>
      <p>
        {de
          ? 'Beim Start der Anmeldung merkt sich ein Cookie für höchstens zehn Minuten die gewählte Sprache, damit du in derselben Sprache zurückkommst. Sitzungscookies halten dich angemeldet, bis du dich abmeldest oder die Sitzung abläuft oder widerrufen wird. Konto und Rechte bleiben für die Dauer der Zugangsverwaltung gespeichert. Entwürfe und veröffentlichte Inhalte liegen bis zu ihrer Löschung in der Datenbank. Für temporäre Entwürfe und Budgeteinstellungen nutze ich zusätzlich den lokalen Browserspeicher.'
          : 'When you start signing in, a cookie remembers your chosen language for up to ten minutes so you can return in the same language. Session cookies keep you signed in until you sign out or the session expires or is revoked. Account and permission records are kept for as long as needed to manage access. Drafts and published content remain in the database until deleted. Temporary drafts and budget preferences also use browser storage.'}
      </p>
      <h3>{de ? 'Optionale Textassistenz' : 'Optional writing assistance'}</h3>
      <p>
        {de ? (
          <>
            Nur ich als Betreiber kann Orbit nutzen. Erst auf meine Anforderung
            gehen die ausgewählten Texte oder Projektangaben zur Übersetzung
            oder für Vorschläge an {openai}. Das Dashboard speichert für die
            Kostenkontrolle Nutzer-ID, Zeitpunkt, Aufgabe, Modell,
            Ergebnisstatus, Tokenzahlen und Kostenschätzung. Der Verlauf enthält
            keine Eingabe- oder Antworttexte. Die Messwerte laufen nicht
            automatisch ab. Beim Löschen des zugehörigen Kontos werden sie
            entfernt.
          </>
        ) : (
          <>
            Only I, as the operator, can use Orbit. Only when I request a
            translation or suggestions are the selected text or project details
            sent to {openai}. For cost control the dashboard records the user
            ID, time, task, model, outcome, token counts and estimated cost.
            This history contains no prompts or answers. Measurements do not
            expire automatically. They are deleted with the associated account.
          </>
        )}
      </p>
    </>
  );
}

/** Require a specific explanation whenever a new footer destination is registered. */
const appDetails = {
  teacherbuddy: TeacherBuddy,
  'it-counts': ItCounts,
  'the-coding-vault': Vault,
  dashboard: Dashboard,
} satisfies Record<LegalApp, (props: { de: boolean }) => ReactNode>;

export function AppPrivacy({
  app,
  language,
}: {
  app?: LegalApp;
  language: Language;
}) {
  const de = language === 'de';
  const Details = app && appDetails[app];
  return (
    <>
      {Details ? (
        <Details de={de} />
      ) : (
        <p>
          {de
            ? 'Beim Aufruf der Startadresse ohne Sprachkürzel wähle ich anhand der Spracheinstellung deines Browsers Deutsch oder Englisch. Danach entscheidet der Link, zum Beispiel /de oder /en. Dafür setze ich kein Sprachcookie.'
            : 'When you visit the root address, your browser’s language preference determines whether you see German or English. After that, the URL, such as /de or /en, sets the language. This requires no language cookie.'}
        </p>
      )}
      <h3>{de ? 'Was im Browser bleibt' : 'What stays in your browser'}</h3>
      <p>
        {de ? (
          <>
            Dein Browser merkt sich die gewählte helle oder dunkle Ansicht im
            lokalen Speicher
            {!app && (
              <>
                {' '}
                unter <code>website-theme</code>
              </>
            )}
            .{' '}
            {app && app !== 'it-counts' && (
              <>
                Die Einstellung für die Seitenleiste kann er sieben Tage im
                Cookie <code>sidebar_state</code> speichern.{' '}
              </>
            )}
            Lokale Einträge bleiben erhalten, bis du sie änderst oder die
            Websitedaten löschst. Dabei gehen auch rein lokal gespeicherte
            Inhalte verloren.
          </>
        ) : (
          <>
            Your browser remembers the light or dark theme you select in local
            storage
            {!app && (
              <>
                {' '}
                under <code>website-theme</code>
              </>
            )}
            .{' '}
            {app && app !== 'it-counts' && (
              <>
                It can keep the sidebar preference in a{' '}
                <code>sidebar_state</code> cookie for seven days.{' '}
              </>
            )}
            Local entries remain until you change them or clear site data.
            Clearing site data also deletes any content stored only in this
            browser.
          </>
        )}
      </p>
      <p>
        {de
          ? 'Wenn du im Dashboard angemeldet bist, kann dein Browser Sitzungscookies der gemeinsamen Domain auch an andere Bubbles-Verse-Seiten mitsenden. Sie dienen der Anmeldung und geben dir dort keine zusätzlichen Rechte.'
          : 'If you are signed in to the dashboard, your browser may also send session cookies for the shared domain to other Bubbles-Verse sites. They are used for authentication and do not give you extra permissions there.'}
      </p>
    </>
  );
}
