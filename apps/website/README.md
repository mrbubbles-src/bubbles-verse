# Persönliche Website

Manuel Fahrenholz tritt auf `mrbubbles-src.dev` auch als MrBubbles auf. Die Website zeigt auf Deutsch und Englisch sein Porträt, die Projekte, die Maskottchen des Bubbles-Verse, seine KI-Crew, den Werdegang und direkte Kontaktlinks.

## Start im Monorepo-Root

```sh
bun install
bun run --filter website dev
```

Die lokale Adresse ist http://localhost:3000. Die App verwendet die gemeinsamen ESLint-, TypeScript-, PostCSS- und UI-Pakete. Montserrat wird mit der App ausgeliefert. Für diese Startseite sind keine Umgebungsvariablen erforderlich.

## Sprachen

| Seite       | Deutsch           | Englisch           |
| ----------- | ----------------- | ------------------ |
| Startseite  | `/de`             | `/en`              |
| Impressum   | `/de/impressum`   | `/en/legal-notice` |
| Datenschutz | `/de/datenschutz` | `/en/privacy`      |

Am Einstieg `/` wählt `proxy.ts` über `Accept-Language` Deutsch oder Englisch und leitet mit Status 307 weiter. Ohne Treffer gilt Deutsch. Suchparameter bleiben erhalten. Ein expliziter Sprachpfad gilt unabhängig vom Browser. Unpassende Kombinationen wie `/de/privacy` liefern bereits vor dem Streaming einen 404-Status.

Der [Next.js App Router](https://nextjs.org/docs/app/guides/internationalization) erzeugt unter `app/[lang]` beide Sprachfassungen inklusive `<html lang>`. `data/languages.ts` verbindet die Startseiten und die lokalisierten Rechtstexte für Navigation, kanonische URLs und Sprachalternativen. `i18n/dictionaries.ts` lädt die typisierten JSON-Wörterbücher für Navigation, Überschriften, Bedienelemente und Kontakt auf dem Server. Begrüßung und Einleitungen kommen aus [dem Dashboard](docs/contracts/dashboard-content.md) oder den gemeinsamen Standardtexten. Lokal zeigen [Deutsch](http://website.mrbubbles.test:3000/de/empty-preview) und [Englisch](http://website.mrbubbles.test:3000/en/empty-preview) die Website vor der ersten Veröffentlichung. Die Rechtstexte bleiben als übersetzte Komponenten unter `components/legal/`.

Die Erde in der Kopfzeile wechselt zur entsprechenden Seite und übernimmt die aktuelle Sprungmarke, etwa `#dotty`. Ohne Sprungmarke öffnet sie nach dem Scrollen den sichtbaren Abschnitt der Startseite. Der englische Einstieg reserviert über `data-measure` mindestens die Höhe des deutschen Texts und die deutsche Buttonbreite. So bleiben Porträt und Aktionen beim Wechsel auf gleicher Höhe.

Der gemeinsame `LanguageLink` aus `@bubbles/ui` wechselt per App Router ohne Dokumentwechsel und lässt die Scrollposition stehen. Die Startseite wartet auf den übersetzten Inhalt (`instant = false`), damit kein Ladeplatzhalter im Übergang erscheint. `app/navigation.css` hält Porträt und Signatur während des Umblätterns an Ort und Stelle. Mit reduzierter Bewegung erfolgt der Wechsel direkt. Ohne JavaScript führt der normale Link zur übersetzten Seite.

Mit [lokalem Chromium](docs/contracts/public-profile.md) und laufender Website prüft `WEBSITE_TEST_ORIGIN=http://localhost:3000 bun run --filter website test:language` die Tastaturbedienung auf schmalen und breiten Bildschirmen. Der Test kontrolliert die Höhe des Einstiegs und die Übergänge zwischen den Himmelsabschnitten in beiden Sprachen und Farbschemata. Beim Umblättern prüft er die Neigung des Porträts und bei geöffnetem Sprachhinweis in beiden Richtungen Dokument, Sprungmarke, Scrollposition und Animation.

## Öffentliche Darstellung

Ohne JavaScript bleiben die Geschichten der Maskottchen und die Rollen im Werdegang direkt lesbar. Die Profilbeschreibung ist unter `#about`, der Kontakt unter `#kontakt` erreichbar.

Die [Hinweise zu Markdown, Suchfreigabe und HTTP-Prüfung](docs/contracts/public-profile.md) erklären die zweite Darstellung der Profile unter `/de.md` und `/en.md`. `/llms.txt` führt zu beiden Fassungen. Die Indexierung bleibt bis zur Freigabe für die öffentliche Umgebung ausgeschaltet.

Die [Linkbilder](../../packages/social-cards/README.md) entstehen mit `next/og`. Über `/api/og/de` und `/api/og/en` lässt sich das jeweilige Motiv direkt prüfen. Die Rechtstexte teilen sich das Bild der gewählten Sprache. Die Bildtexte sind unabhängig von Entwürfen im Dashboard.

Die Signaturadressen [logo-og.png](https://mrbubbles-src.dev/logo-og.png) und [srcicon.png](https://mrbubbles-src.dev/srcicon.png) bleiben stabil. Beim Dev-Start und Build entstehen transparente PNGs aus `public/images/bubbles-logo-full.webp` und `bubbles-icon.webp`. In Mail nur die Höhe vorgeben und die Breite automatisch wählen. Mailprogramme können ältere Versionen zwischenspeichern.

Kopf- und Fußzeile verwenden `public/images/display/wordmark.webp`. Bei einem Logowechsel den Ausschnitt ab (632, 261) in 706 × 118 px auf 353 × 59 px skalieren und verlustfrei als WebP speichern. Für die Maskottchenansicht wird nur `mascots/dashboard.webp` durch `display/orbit.webp` ersetzt (387 × 251 px, WebP-Qualität 95, Alphakanal verlustfrei). Beide Dateien aus den Originalen in `public/images/` erzeugen und bei einem Motivwechsel mit aktualisieren. Eigene Bilder aus dem Dashboard behalten ihre URL.

## Inhalte

`getWebsiteContent(language)` in [data/website-content.ts](data/website-content.ts) liefert die lokalisierten Projekte, Maskottchen und Stationen unabhängig von den JSON-Wörterbüchern. Leere Listen blenden die zugehörigen Abschnitte und Links aus. Alle drei Listen kommen gemeinsam [aus dem Dashboard](docs/contracts/dashboard-content.md). Nur eine lokale Entwicklung ohne aktive Anbindung verwendet die Beispieldaten in `data/{career,projects,mascots}.ts`. Der Entwicklungsserver erlaubt die automatische Aktualisierung unter `website.mrbubbles.test`.

- Der Werdegang unterstützt Organisationen, Rollen und persönliche Stationen wie die ehrenamtliche Unterstützung in der Familie. Der Werdegang verwendet [Work Experience von Chánh Đại](https://chanhdai.com/components/work-experience-component) als shadcn-Registry-Quellcode mit zugehörigem Icon und [MIT-Lizenz](components/career/LICENSE). Organisationen und Rollen lassen sich unabhängig aufklappen. Die Übergänge nutzen die Größenangaben der [Base-UI-Panels](https://base-ui.com/react/components/collapsible) und respektieren reduzierte Bewegung. `CareerViewport` misst mit `ResizeObserver` die ersten drei geschlossenen Stationen samt Umbrüchen. Bei weiteren Stationen oder geöffneten Details scrollt die Liste innerhalb dieser Höhe. Die Scrollleiste und die weichen Ränder zeigen, wo es weitergeht.
- Bis zu vier Einträge mit numerischem `pin` werden hervorgehoben, kleinere Zahlen zuerst. Die übrigen Einträge behalten ihre redaktionelle Reihenfolge, auch überzählige Pins. `live`, `github` und `image` sind unabhängig optional. Ohne verfügbares Bild erscheint ein Platzhalter.
- Jedes Projekt hat pro Sprache zwei Texte in `copy.de` und `copy.en`. Nur die tatsächlich hervorgehobenen Einträge zeigen `featuredDescription` (maximal 111 Zeichen). Alle anderen zeigen `shortDescription` (maximal 47 Zeichen). Beim Umpinnen bleiben beide Texte erhalten. `projectDescription` prüft den aufgelösten Text auf Inhalt und Länge, einschließlich Leerzeichen. Ein zusammengesetztes Emoji zählt als ein Zeichen. Die Tests prüfen beide Texte für alle lokalen Projekte in beiden Sprachen. Die Anzeige kürzt sie nicht ab.
- Der Orbit zeigt die ausgewählte Figur und bis zu vier Nachbarn. Ohne Direktlink ist die erste Figur im HTML ausgewählt. Bei größeren Familien wechselt alle 8,5 Sekunden ein Außenplatz, solange der Orbit sichtbar, unpausiert und frei von Maus und Tastaturfokus ist. Die seitlichen Pfeile wechseln einzelne Nachbarn auch während der Pause. Erst die Wahl einer Figur ändert Geschichte und Link. Alte ID-Links bleiben lesbar.
- Die feste Sektion [The Crew](components/crew.tsx) ordnet die Namen direkt am Polaroid mit dem vollständigen 3:2-Bild zu. Bei einem Bildwechsel auch die Positionen in [crew.css](app/crew.css) und die Pfeile prüfen. Die Texte stehen in den beiden Sprachdateien unter `crew`.
- Für eine Verknüpfung `mascotId` am Projekt setzen und `{mascot}` in einem oder beiden Beschreibungsfeldern einsetzen. Die erste Erwähnung verlinkt den aktuellen Namen. Fehlt die Figur, steht an derselben Stelle der Projekttitel ohne Link.
- Ein bis zwei weitere Projekte stehen untereinander. Ab drei Einträgen zeigt `ProjectBand` ein Laufband mit Pause und Listenansicht. Pro Projekt vergehen 17 Sekunden. Auf kleinen Bildschirmen und bei Touch verschiebt `useProjectScroll` die horizontale `ScrollArea`. Drei Sekunden nach dem letzten Wischen oder Nachrollen läuft das Band an derselben Stelle weiter. Die Pausentaste hält es bis zum Fortsetzen an, auch beim Wechsel in die Liste. Maus und Tastaturfokus unterbrechen die Bewegung. Bei reduzierter Bewegung und ohne JavaScript bleibt die Reihe manuell scrollbar. `Rheinblick` und `Abendrunde` gibt es nur in der lokalen Beispielansicht. Eigene `items` werden immer unverändert übernommen.
- Wortmarke, Profilbild und die ursprünglichen Maskottchen liegen in `public/images/`. Neue Bilder kommen aus dem passenden Cloudinary-Ordner. Die Favicons und das Manifest liegen direkt in `app/`, die Manifestbilder in `public/`. Die Kölner Panoramen, die vier Projekttitelbilder und Vaultys Neugestaltung sind KI-generiert. Die Website verwendet für Buddy und Dotty KI-Überarbeitungen der Originale.

## Kontakt und Veröffentlichung

Das [Footer-Paket](../../packages/footer/README.md) verbindet alle aktiven Apps mit dem gemeinsamen Impressum und ihren Datenschutzhinweisen. Die Website veröffentlicht pro App `/de/datenschutz/<app>` und `/en/privacy/<app>`. Der Sprachwechsel behält die App bei. Die Angaben aus dem bisherigen Impressum sind für die Vorschau bestätigt. Vor jeder neuen App und bei neuen Datenflüssen die [Freigabe-Checkliste](../../docs/contracts/app-notices.md) durchgehen.

## Darstellung

Die Seite startet mit dem Kölner Abendbild. Der Schalter wechselt mit einer 1,25 Sekunden langen View Transition zum Morgenbild und zurück. Bei reduzierter Bewegung oder fehlender Browserunterstützung erfolgt der Wechsel direkt. `@bubbles/theme` speichert die Auswahl unter `website-theme` im lokalen Browserspeicher.

Die Kopfzeile und `.intro` füllen zusammen mindestens die erste Bildschirmhöhe (`100svh`). Auf schmalen Geräten reicht der Einstieg bis `100lvh`, damit unter der schwebenden Browserleiste keine Überschrift hervorschaut. Der untere Abstand berücksichtigt den Höhenunterschied der Browserleisten. Bei flachen Laptopfenstern richtet sich die Größe von Begrüßung und Porträt nach dem Platz über den Domspitzen. Das Panorama und die Himmelsmaske behalten ihre gemeinsamen Proportionen. Längere Texte können den Einstieg vergrößern. Die Sternwarte wächst mit dem verfügbaren Seitenrand, damit der Weg Abstand zu den Projektbildern hält. Der Abstand zwischen Projekten und Maskottchen gehört zum Innenabstand der Projekte. So bleibt der Himmel auch unter dem Laufband durchgehend sichtbar.

Nur Sprach- und Farbschalter zeigen shadcn-Tooltips aus `@bubbles/ui`. Sie erscheinen beim Tastaturfokus oder nach kurzem Verweilen mit der Maus. Die zugänglichen Namen der Bedienelemente stehen unabhängig davon über `aria-label` zur Verfügung.

`Sky` zeigt morgens Sonne und Vögel, nachts einzeln funkelnde Sterne und das Sternbild Drache. Das Sternbild lässt sich per Klick, Touch oder Tastatur aktivieren. Die Sterne und das Sternbild liegen hinter den Planeten und Monden. `FlyingDragon` fliegt davor und bleibt wie die Planeten hinter den Domspitzen. Beide Flugbahnen laufen unabhängig. Die transparente Taste liegt über der Szene, damit das Sternbild auch bei einer Überlagerung bedienbar bleibt. Einmal pro Runde kommt der Drache auch von selbst.

Unter 40 rem verwendet `Starlight` im Einstieg eigene Positionen für die Lichtpunkte. Nur der statische Sternenhintergrund trägt eine Maske. Die Sternwarte liegt direkt im Himmel der Projekte. So muss Safari für das Funkeln und die Sternwarte keine zusätzlichen Grafikebenen über die ganze Projektliste anlegen. Beim Prüfen auf dem iPhone die Seite auch von Hand wischen. Automatisches Scrollen lässt die Safari-Leisten meist stehen und kann andere Bildzeiten ergeben.

`PassingPlanet` wählt den ersten Himmelskörper nach der Hydrierung. Jede Runde zeigt unseren Mond und die sieben anderen Planeten einmal. Auch beim Rundenwechsel gibt es keine direkte Wiederholung. Nur das Ende der CSS-Animation `crossing` löst die nächste Auswahl aus. Die Seite variiert Richtung, Flughöhe, Dauer und Pause. Unter 40 rem stehen Name und Porträt nebeneinander. Darunter bleibt eine eigene Zeile für den Himmel, die Flugbahnen und die Skyline frei. Der Fließtext und die Links darunter können unabhängig davon wachsen. Die Monde teilen sich mit dem Planeten einen CSS-3D-Raum. Die Auswahl der Monde, Größen, Abstände und Zeiten dienen der Illustration.

`SectionSky` setzt den Himmel unterhalb des Einstiegs fort. Am Tag ziehen Wolken, Vögel und Heißluftballons vom Morgen bis zum Abend vorbei. Nachts führt der Weg von der Sternwarte über die Galaxie der Maskottchen und die Papierlaternen der Crew zu den Polarlichtern. Bei Tagesanbruch rollt der erste Zug über die Hohenzollernbrücke. `app/day-sky.css` und `app/night-sky.css` wählen die passende Darstellung schon vor der Hydrierung. Das Attribut `scene` legt das Nachtmotiv je Abschnitt fest. Die Galaxie folgt direkt der Größe und Position von `.orbit-stage`, der Rhein dem Platz neben der Signatur.

Die Sternwarte hat eine Zeichenfläche von 680 × 256. Nur der Ausschnitt `400 0 120 120` von `telescope.svg` bewegt sich. Das Teleskop schwenkt um den Punkt (492, 85) hinter dem Rand der Kuppel. Bei Änderungen an der Sternwarte oder an `ridges.svg` die Position der Fensterlichter in `app/night-sky.css` mitprüfen. Die Galaxie dreht sich innerhalb einer fest geneigten Scheibe. Die Laternen pulsieren zeitversetzt und leuchten über den oberen Rand der Crew hinaus. Am Tag blendet eine gemeinsame Maske Sonne und Wolken zur Fußzeile aus.

`Aurora` zeichnet die Falten des Polarlichts mit einem wiederverwendeten Lichtstrahl auf einem Canvas. Die Animation läuft nur nachts im sichtbaren Bereich und hält bei einer Pause das letzte Bild. Bis zum ersten gezeichneten Bild, bei anfänglich reduzierter Bewegung oder ohne 2D-Kontext zeigen `aurora.svg` und `aurora-fold.svg` ein statisches Polarlicht.

Nachts erscheint nach 5 bis 12 Sekunden im sichtbaren Bereich ein Himmelskörper. Der Wechsel zum Tag beendet den Timer und blendet laufende Flüge aus. Die Abschnitte teilen sich eine gemischte Reihenfolge. Frühestens nach drei Durchgängen kann der Drache erscheinen. Pro Abschnitt folgen 48 bis 90 Sekunden Ruhe.

`LogbookSketch` zeigt am Tag einen Papierdrachen, einen Gipfel mit Fahne, ein Herz auf der Tasse und auf den rechtlichen Seiten eine Sonne hinter einer Wolke. Der Papierflieger beim Kontakt bleibt in beiden Ansichten gleich. Nachts erscheinen Sternschnuppe, Widder und Sterne. Auf Impressum und Datenschutz zieht ein Punkt seine Bahn um das Symbol. Die Sternschnuppe wartet, bis die Seite mindestens 96 px gescrollt ist und der obere Rand der Zeichnung mindestens 96 px über dem unteren Fensterrand liegt. So beginnt der Flug auch auf hohen Bildschirmen erst beim Scrollen zu den Projekten.

Die gestrichelten Linien bewegen sich nach dem ersten Zeichnen in Abständen weiter. Die Strecke in `app/sketches.css` ist jeweils ein Vielfaches von Strich und Lücke im SVG. So springt die Linie beim Wiederholen nicht. Für den Papierflieger bleiben Hover und Tastaturfokus unabhängig vom regelmäßigen Gleitflug.

Die gemeinsame Pausentaste erscheint beim Tastaturfokus im Einstieg. `SkyMotionProvider` steuert die Bewegung auf der Seite, einschließlich der Skizzen, Fensterlichter und Lichtpunkte zwischen den Stationen. Innerhalb derselben Sprache bleibt die Pause auch beim Wechsel über die internen Footer-Links erhalten. `useSkyScene` pausiert außerhalb des sichtbaren Bereichs und bei inaktivem Tab. Außerhalb des Bildschirms gibt die Szene die Animationsebenen der funkelnden Sterne frei. Eine manuelle Pause hält ihre aktuelle Position fest. Reduzierte Bewegung ergibt eine statische Ansicht ohne Flug- oder Pausentaste.

Die Scrollleiste im Werdegang erscheint bei Maus oder Tastaturfokus. Auf dem Handy zeigen Schatten an, wo weitere Stationen folgen. Der Innenabstand der aufklappbaren Zeilen bleibt beim Überfahren und Öffnen gleich. Die Jahreszahlen fluchten mit dem letzten, festen Eintrag.

Die Grafiken liegen in `public/images/sky/`. Die Maske `horizon.svg` folgt den Konturen des Kölner Abendbilds. Die Maske liegt nur auf dem statischen Vordergrund vor den Flugbahnen. Maske und beide Panoramen skalieren im Verhältnis 3 zu 1 mit demselben Ausschnitt (`--panorama`). Auf schmalen Geräten werden die Seiten beschnitten. Beim Austausch des Panoramas die Maske anpassen und den Durchgang hinter den Domspitzen auf Desktop und Mobilgeräten prüfen.

`Wordmark` zeigt in Kopf und Kontaktbereich den Schriftzug aus dem Originallogo. Im hellen Design trennt ein SVG-Farbfilter die Buchstaben von der dunklen Kontur. Bei einem neuen Logo die Ausschnittkoordinaten und die Farben in beiden Ansichten prüfen.

`MascotFamily` lässt die Geschichten im selben CSS-Grid. Die längste Zeile mit Name und Spruch und der längste Text bestimmen getrennt die Höhe. Nur der ausgewählte Tab ist sichtbar und für assistive Technik zugänglich.

Die Navigation bleibt beim Scrollen sichtbar. Über Köln ist der Hintergrund zunächst transparent. Auf den ersten 64 px Scrollstrecke blendet sich die Glasfläche ein. Die rechtlichen Seiten behalten sie durchgehend. Das Logo führt zur Startseite der gewählten Sprache. Ab 120 px Scrollstrecke führt der separate Pfeil zum Anfang der aktuellen Seite. Ab 90 rem Breite steht die Beschriftung daneben.

Unter 56 rem öffnet sich die Navigation als Sheet. Die Navigation und die Maskottchen verwenden `useMovingUnderline` für Maus und Tastatur. Beim Überfahren bleibt die ausgewählte Geschichte geöffnet. Externe Websites öffnen in einem neuen Tab.

Der gemeinsame Footer zeigt den übersetzten Hinweis auf Catppuccin über seinen Inhaltsslot. Das Jahr wird automatisch ermittelt und mit dem Footer stundenweise gecacht.

`app/globals.css` definiert Farben, Links und Einstieg. Navigation, Himmel, Skizzen, Projekte, Laufband, Maskottchen und Crew haben eigene Stylesheets in `app/`. `app/logbook.css` enthält Werdegang und Kontakt.

## Prüfen

```sh
bun run --filter website lint
bun run --filter website typecheck
bun run --filter website test:run
bun run --filter website build
```
