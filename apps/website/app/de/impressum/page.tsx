import type { Metadata } from 'next';

import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Impressum · Manuel Fahrenholz',
  robots: { index: false },
};

/** Shows the provider and editorial contact confirmed for the local preview. */
export default function ImprintPage() {
  return (
    <>
      <h1>Impressum</h1>
      <h2>Anbieter und redaktionell verantwortlich</h2>
      <address>
        Manuel Fahrenholz
        <br />
        Am Maarhof 28
        <br />
        51145 Köln
        <br />
        Deutschland
      </address>
      <h2>Kontakt</h2>
      <address>
        <a href="mailto:contact@mrbubbles-src.dev">contact@mrbubbles-src.dev</a>
        <br />
        <a href="tel:+491727284635">+49 172 7284635</a>
      </address>
      <h2>Datenschutz</h2>
      <p>
        Wie ich mit deinen Daten umgehe, steht in den{' '}
        <Link href="/de/datenschutz">Datenschutzhinweisen</Link>.
      </p>
    </>
  );
}
