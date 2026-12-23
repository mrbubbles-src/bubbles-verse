# Öffentliches Profil und Markdown

Die HTML-Startseiten enthalten bereits beim ersten Abruf die Vorstellung, veröffentlichte Projekte und direkte Kontaktmöglichkeiten. Beide Sprachen verwenden dieselbe Person und dieselben öffentlichen Profil-Links in [data/profile.ts](../../data/profile.ts). Das strukturierte Profil beschreibt Manuel Fahrenholz als MrBubbles. Es enthält keine private Telefonnummer oder Straßenanschrift.

## Adressen und Quellen

| Adresse                         | Antwort                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/`                             | HTML leitet nach Sprachauswahl mit 307 weiter. Bei bevorzugtem Markdown kommt das gewählte Profil direkt. |
| `/de`, `/en`                    | HTML oder Markdown nach `Accept`, jeweils mit festem Sprachvorrang                                        |
| `/de.md`, `/en.md`, `/index.md` | Direkte Textfassungen. Der Index steht für Deutsch.                                                       |
| `/llms.txt`                     | Kurzer Wegweiser zu beiden Profilen, Kontakt und Rechtstexten                                             |
| `/robots.txt`, `/sitemap.xml`   | Freigabe und kanonische Profil-URLs für Suchdienste                                                       |

[profileMarkdown](../../data/markdown.ts) verwendet dieselben Übersetzungen, Projektplätze, Maskottchen und Stationen wie die HTML-Seite. Texte in Tabs und aufklappbaren Rollen stehen vollständig zur Verfügung. Beispielprojekte, Dekoration und Schalter entfallen. Links zu den Rechtstexten führen zur jeweiligen HTML-Quelle. Beide Rechtstexte bleiben als Entwürfe auf `noindex`. Das schützt die Seiten nicht vor direktem Zugriff. Vor Veröffentlichung müssen die Angaben und die öffentliche Sichtbarkeit der Kontaktdaten geprüft werden.

Der [Dashboard-Abruf](dashboard-content.md) versorgt beide Darstellungen über `getWebsiteContent`. Das Datum in `app/sitemap.ts` bezieht sich weiterhin auf die letzte manuell erfasste Änderung. Vor der Suchfreigabe nachführen. Für eine automatische Aktualisierung von `lastModified` fehlt ein gemeinsamer Zeitstempel, der auch zurückgezogene Einträge berücksichtigt.

## HTTP und Caching

`proxy.ts` behandelt Dokumentabrufe per GET und HEAD. `negotiator` berücksichtigt Prioritäten, UTF-8 und ausgeschlossene Formate. Ein einfacher Wildcard-Header führt zu HTML. Unbekannte Markdown-Adressen liefern 404 und Links zurück zum Profil. Next.js-Transport, Server Actions, Bilder und technische Endpunkte erhalten keine Markdown-Umschreibung. Der interne Handler akzeptiert nur die bekannten Sprachcodes.

Die HTML-Seite verweist per `rel="alternate"` auf Markdown. Die Textfassung verweist per HTTP-Link auf die HTML-Adresse als kanonische Quelle. Die Antworten nennen den Wegweiser über `rel="describedby"`. Der Markdown-Handler variiert nach Format und Sprache. Next.js 16.5 ersetzt den eigenen `Vary`-Header bei HTML lokal durch die RSC-Felder. Für beide Formate gilt `Cache-Control: private, no-cache, must-revalidate` und `CDN-Cache-Control: no-store`. Der Browser muss die Antwort vor der Wiederverwendung revalidieren. Die vorgerenderten Inhalte bleiben im Next.js-Cache. Der Markdown-Handler setzt die Cache-Vorgaben auch in seiner eigenen Antwort, weil Next.js sonst beim Vorberechnen eine gemeinsame Cache-Dauer aus der Datenquelle übernimmt. Bei Auswahl des Hosters auf der ausgehenden Antwort `Accept` zu den bestehenden `Vary`-Feldern hinzufügen und das Verhalten am CDN erneut prüfen.

## Prüfung vor der Freigabe

Ohne ausdrückliche Freigabe bleiben die Suchindizierung gesperrt und die Sitemap leer. Nur für die öffentliche Umgebung `WEBSITE_INDEXING_ENABLED=true` bei Build und Laufzeit setzen. Die App berücksichtigt auch den Vorschaukontext von Vercel und Netlify. Lokal kann man den Betrieb ohne Veröffentlichung testen.

```sh
WEBSITE_INDEXING_ENABLED=true bun run --filter website build
WEBSITE_INDEXING_ENABLED=true bun run --filter website start --hostname 127.0.0.1 --port 31743
# In einem zweiten Terminal
WEBSITE_INDEXING_ENABLED=true bun run --filter website test:public
```

Für den Test einer Vorschau die Variable in allen drei Befehlen weglassen. Nach dem Deployment `WEBSITE_TEST_ORIGIN=https://mrbubbles-src.dev` beim HTTP-Test ergänzen. Der Test ruft die Dokumente ohne JavaScript oder Anmeldung ab. Er prüft beide Sprachfassungen, die Erreichbarkeit mit vier Crawler-Kennungen, den Wechsel zwischen HTML und Markdown, die Indexierung und unbekannte URLs. Für `https://mrbubbles-src.dev` erwartet er zusätzlich `Accept` als eigenen Eintrag in `Vary` der HTML-Antwort. `Accept-Encoding` allein genügt dafür nicht. Er startet keinen externen Scan.

Anschließend den veröffentlichten Einstieg über [Is Agentic](https://is-agentic.com/docs) prüfen und auf den Zeitpunkt des Reports achten. Die Seite ist als `content` eingestuft. Die Angabe wählt die Berichtsansicht. Eine Punktzahl ergibt sich erst aus dem öffentlichen Scan einschließlich Weiterleitungen, CDN und externer Auffindbarkeit.
