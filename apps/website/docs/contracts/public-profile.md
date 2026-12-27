# Öffentliches Profil und Markdown

Die HTML-Startseiten enthalten bereits beim ersten Abruf die Vorstellung, veröffentlichte Projekte und direkte Kontaktmöglichkeiten. Beide Sprachen verwenden dieselbe Person und dieselben öffentlichen Profil-Links in [data/profile.ts](../../data/profile.ts). Das strukturierte Profil beschreibt Manuel Fahrenholz als MrBubbles. Es enthält keine private Telefonnummer oder Straßenanschrift.

Ohne JavaScript zeigen die Profilseiten dieselben veröffentlichten Geschichten und Stationen als Liste. `static-profile.tsx` verwendet dafür den bereits geladenen Stand. Der Text der Rollen erlaubt grundlegende Markdown-Formatierung ohne eingebettete Bilder und HTML.

Die JSON-LD-Daten verbinden die Sprachfassungen und verweisen auf Vorstellung, Kontakt und Datenschutz. Eine Berufsbezeichnung und Organisation erscheinen nur bei genau einer offenen Rolle eines als aktuell markierten Arbeitgebers. Bei fehlender Veröffentlichung entfallen beide Angaben.

## Adressen und Quellen

| Adresse                         | Antwort                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/`                             | HTML leitet nach Sprachauswahl mit 307 weiter. Bei bevorzugtem Markdown kommt das gewählte Profil direkt. |
| `/de`, `/en`                    | HTML oder Markdown nach `Accept`, jeweils mit festem Sprachvorrang                                        |
| `/de.md`, `/en.md`, `/index.md` | Direkte Textfassungen. Der Index steht für Deutsch.                                                       |
| `/llms.txt`                     | Kurzer Wegweiser zu beiden Profilen, Kontakt und Rechtstexten                                             |
| `/robots.txt`, `/sitemap.xml`   | Freigabe und kanonische Profil-URLs für Suchdienste                                                       |

[profileMarkdown](../../data/markdown.ts) verwendet dieselben Übersetzungen, Projektplätze, Maskottchen und Stationen wie die HTML-Seite. Texte in Tabs und aufklappbaren Rollen stehen vollständig zur Verfügung. Beispielprojekte, Dekoration und Schalter entfallen. Links zu den Rechtstexten führen zur jeweiligen HTML-Quelle. Beide Rechtstexte bleiben als Entwürfe auf `noindex`. Das schützt die Seiten nicht vor direktem Zugriff. Vor Veröffentlichung müssen die Angaben und die öffentliche Sichtbarkeit der Kontaktdaten geprüft werden.

Beide Darstellungen nutzen denselben [Dashboard-Abruf mit getrennten Caches](dashboard-content.md). Das Datum in `app/sitemap.ts` bezieht sich weiterhin auf die letzte manuell erfasste Änderung. Vor der Suchfreigabe nachführen. Für eine automatische Aktualisierung von `lastModified` fehlt ein gemeinsamer Zeitstempel, der auch zurückgezogene Einträge berücksichtigt.

## HTTP und Caching

`proxy.ts` behandelt Dokumentabrufe per GET und HEAD. `negotiator` berücksichtigt Prioritäten, UTF-8 und ausgeschlossene Formate. Ein einfacher Wildcard-Header führt zu HTML. Unbekannte Markdown-Adressen liefern 404 und Links zurück zum Profil. Next.js-Transport, Server Actions, Bilder und technische Endpunkte erhalten keine Markdown-Umschreibung. Der interne Handler akzeptiert nur die bekannten Sprachcodes.

Die HTML-Seite verweist per `rel="alternate"` auf Markdown. Die Textfassung verweist per HTTP-Link auf die HTML-Adresse als kanonische Quelle. Die Antworten nennen den Wegweiser über `rel="describedby"`. Der Markdown-Handler variiert nach Format und Sprache.

Die App setzt für beide Formate `Cache-Control: private, no-cache, must-revalidate` und `CDN-Cache-Control: no-store`. Die vorgerenderten Inhalte bleiben im Next.js-Cache. Der Markdown-Handler setzt die Cache-Vorgaben auch in seiner eigenen Antwort, weil Next.js sonst beim Vorberechnen eine gemeinsame Cache-Dauer aus der Datenquelle übernimmt.

Next.js 16.5 überschreibt bei HTML das `Vary` aus dem Proxy mit den RSC-Feldern. Wenn der Browser die HTML-Antwort wiederverwendet, kann er dadurch auch auf `Accept: text/markdown` HTML liefern. Für GET und HEAD auf `/de` und `/en` ergänzt [vercel.json](../../vercel.json) deshalb das ausgehende `Vary` um `Accept`. Die [Vercel-Regel](https://vercel.com/docs/project-configuration/vercel-json#transform-examples) behält vorhandene Felder und die Cache-Dauer bei.

## Prüfung vor der Freigabe

Ohne ausdrückliche Freigabe bleiben die Suchindizierung gesperrt und die Sitemap leer. Nur für die öffentliche Umgebung `WEBSITE_INDEXING_ENABLED=true` bei Build und Laufzeit setzen. Die App berücksichtigt auch den Vorschaukontext von Vercel und Netlify. Lokal kann man den Betrieb ohne Veröffentlichung testen.

```sh
WEBSITE_INDEXING_ENABLED=true bun run --filter website build
WEBSITE_INDEXING_ENABLED=true bun run --filter website start --hostname 127.0.0.1 --port 31743
# In einem zweiten Terminal
WEBSITE_INDEXING_ENABLED=true bun run --filter website test:public
```

Für den Test einer Vorschau die Variable in allen drei Befehlen weglassen. Der HTTP-Test ruft die Dokumente ohne JavaScript oder Anmeldung ab. Er prüft beide Sprachfassungen, die Erreichbarkeit mit vier Crawler-Kennungen, den Wechsel zwischen HTML und Markdown, die Indexierung und unbekannte URLs.

Den Browsercache bei laufendem Server separat prüfen. Chromium muss nur einmal pro Playwright-Version installiert werden.

```sh
cd apps/website
bunx --no-install playwright-core install chromium --only-shell --no-remove
bun run test:cache
```

Der Test wechselt in Chromium auf derselben URL für GET und HEAD in beiden Reihenfolgen zwischen HTML und Markdown. Lokal prüft er zuerst die unveränderten Antworten von `next start`. Ein zweiter lokaler Server liefert dieselben Dokumente mit der Regel aus `vercel.json` und nur im Test mit `private, max-age=60`. Wiederholte GET-Abrufe desselben Formats müssen ohne weiteren Serverzugriff auskommen.

Für eine zugängliche Vorschau des geprüften Commits oder nach der Freigabe für `https://mrbubbles-src.dev` bei beiden Tests `WEBSITE_TEST_ORIGIN` auf den jeweiligen Ursprung setzen. Dort prüfen die Tests direkt die ausgelieferten Antworten. `Vary` muss `Accept` als eigenen Eintrag neben den Next.js-Feldern enthalten. `Accept-Encoding` allein genügt dafür nicht.

Anschließend den veröffentlichten Einstieg über [Is Agentic](https://is-agentic.com/docs) prüfen und auf den Zeitpunkt des Reports achten. Die Seite ist als `content` eingestuft. Die Angabe wählt die Berichtsansicht. Eine Punktzahl ergibt sich erst aus dem öffentlichen Scan einschließlich Weiterleitungen, CDN und externer Auffindbarkeit.
