# Website-Inhalte aus dem Dashboard

## Datenquellen

Die URL legt die Sprache fest. Die Bedienoberfläche kommt aus `i18n/de.json` oder `i18n/en.json`. [getWebsiteContent](../../data/website-content.ts) liefert unabhängig davon die drei Listen für Projekte, Maskottchen und Werdegang. Die Redaktion läuft über [Projekte](../../../dashboard/docs/development/website-projects.md) sowie [Startseitentexte, Werdegang und Maskottchen](../../../dashboard/docs/development/website-sections.md) im Dashboard.

Mit `WEBSITE_PROJECTS_ENABLED=1` ist das Dashboard die Quelle aller drei Listen. Eine leere Liste blendet ihren Abschnitt und die dazugehörigen Navigationslinks aus. Bei einem fehlgeschlagenen Abruf erscheinen keine redaktionellen Inhalte aus Beispieldateien. Die statischen Bereiche bleiben sichtbar. Nach zehn Sekunden kann der nächste Abruf die Daten erneut anfragen. Nur eine lokale Entwicklung oder ein Test ohne aktivierte Verbindung verwendet gebündelte Beispiele. Produktion und Vercel-Previews zeigen diese nie. Ohne freigeschaltete Datenquelle sind die Listen absichtlich leer. Next.js kann dann auch die Navigation auf Impressum und Datenschutz vorab erzeugen. Das kurze Zeitfenster für den nächsten Versuch gilt nur bei Fehlern einer eingerichteten Verbindung.

Unter `/website/texts` bearbeitest du die Begrüßung vor „Manuel.“, deine Kurzvorstellung, Ort und Land unter dem Porträt und den Einstieg zum Bubbles-Verse. Die Website verwendet ohne Veröffentlichung die [Standardtexte](../../../../packages/website-content/src/home-copy.ts). Die Einleitung zum Bubbles-Verse bleibt ausgeblendet, solange kein Maskottchen veröffentlicht ist. Die Vorschau unter `/de/empty-preview` oder `/en/empty-preview` zeigt diesen Ausgangszustand nur im lokalen Dev-Server und liest keine Entwürfe.

## Veröffentlichen ohne erneutes Deployment

Beide Apps laufen eigenständig. Hinterlege die Werte aus [der Beispielkonfiguration](../../.env.example) pro Umgebung. Die Website erhält nur den gemeinsamen Serverschlüssel der jeweiligen Umgebung und den öffentlichen Cloudnamen. Datenbankzugang und Cloudinary-Signatur bleiben im Dashboard.

1. Das Dashboard speichert die gemeinsamen Felder und beide Sprachfassungen im Entwurf. Die Website sieht bis zur ausdrücklichen Veröffentlichung weiterhin den vorherigen Stand.
2. [Der Server](../../data/published-content.ts) ruft über `GET /api/website/projects?lang=de|en` die drei veröffentlichten Listen und die optionalen Startseitentexte einer Sprache in einem gemeinsamen Datenbankstand ab. Er prüft Sprache, Umgebung, Datenform und Bildquelle. Lokale Entwicklung nutzt `website_dev`, Vercel Production nutzt `website_prod`. Weder Browser noch Preview bestimmen den Bereich.
3. Das Dashboard veröffentlicht beide Sprachfassungen zusammen oder zieht sie zurück. Es benachrichtigt danach den [festen Endpunkt](../../app/api/projects/revalidate/route.ts). Dieser prüft Schlüssel und Umgebung und verwirft den Cache für `website:content`. Der nächste Abruf von HTML oder Markdown holt den neuen Stand.
4. Bei einer fehlgeschlagenen Benachrichtigung kann das Dashboard die Aktualisierung erneut anstoßen. HTML prüft den Stand nach 300 Sekunden und verwirft ihn nach 3600 Sekunden. Markdown lädt beim ersten Abruf ab 300 Sekunden synchron nach.

HTML behält seinen bisherigen Next.js-Cache. Markdown legt die geprüften öffentlichen Daten je Sprache mit [`use cache: remote`](https://nextjs.org/docs/app/api-reference/directives/use-cache-remote) im [Vercel Runtime Cache](https://vercel.com/docs/runtime-cache) ab. So können mehrere Instanzen sie nutzen. Beide Caches lesen direkt aus derselben Quelle und reagieren auf dasselbe Tag. Lokal verwendet Next.js standardmäßig Prozessspeicher.

## Ausfall und Wiederherstellung

Bei einem Feed-Fehler bleiben die redaktionellen Listen leer. HTML prüft nach 10 Sekunden erneut und verwirft diesen kurzen Cache nach 30 Sekunden. Markdown wartet beim ersten Abruf ab 10 Sekunden auf den neuen Stand. Zurückgezogene Einträge und lokale Beispiele bleiben ausgeblendet. Der Markdown-Handler erzeugt die Antwort pro Anfrage, weil Next.js eine statische Route mit dieser kurzen Cache-Dauer nicht neu erzeugen kann.

Nach einem lokalen Website-Build prüft `bun run --filter website test:feed` beide Sprachen anhand von Veröffentlichung, Aktualisierung, Widerruf, Ausfall und Wiederherstellung. Der Test verwendet eine temporäre Kopie des Builds und einen simulierten Dashboard-Feed. Er startet seinen eigenen lokalen Server.

## Felder und Verknüpfungen

| Inhalt                               | Gemeinsam                                                                                               | Pro Sprache                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Projekt](../../data/projects.ts)    | ID, Titel, Sortierung, optional Bild, Live-Link, GitHub-Link, Pin und `mascotId`                        | `featuredDescription` bis 111 und `shortDescription` bis 47 sichtbare Zeichen |
| [Maskottchen](../../data/mascots.ts) | Interne ID, Name, Bild und Reihenfolge                                                                  | Optionaler Alternativtext, Spruch und Geschichte                              |
| [Werdegang](../../data/career.ts)    | Station mit ID und Reihenfolge, bei Organisationen auch Rollen mit eigenen IDs und bekannten Zeiträumen | Kurzfassung, Rollenbezeichnungen, Beschreibungen und persönliche Notizen      |

- Das Dashboard prüft beim Veröffentlichen Texte, Bildquellen und URLs. Die beiden Projekttexte zählen einschließlich Leerzeichen und eingesetztem Namen in `{mascot}`. Eine Figur lässt sich erst zurückziehen, wenn alle Verknüpfungen in veröffentlichten Projekten gelöst sind. Ein neuer Name muss mit den bestehenden Textlängen vereinbar sein. Bis zu vier Projekte werden angeheftet.
- Die erste veröffentlichte Figur ist vorausgewählt. Beim Wechsel rückt die gewählte Figur in die Mitte. Der Lesetext bleibt stehen. Bei langen Namen oder mehr als sieben Figuren bricht die Auswahl als Liste um. Die Pfeiltasten wechseln die Figur auch bei reduzierter Bewegung.
- Projektlinks, Tabs und Markdown nutzen Namen wie `#dotty`. Gleichlautende und belegte Namen erhalten einen Zähler. Bestehende ID-Links werden beim Öffnen umgeschrieben. Ein neuer Name ändert den öffentlichen Link, die internen Verknüpfungen bleiben bestehen. Fehlt der übersetzte Alternativtext, erscheint der Name.
- Bei einer persönlichen Station wie der ehrenamtlichen Unterstützung in der Familie braucht es weder Arbeitgeber noch Rollen. Die ersten drei geschlossenen Stationen bestimmen die sichtbare Höhe. Weitere Einträge sind in derselben Liste scrollbar.
