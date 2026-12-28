# Changelog

## Unreleased

- Verteile die Lichtpunkte auf dem Handy um Begrüßung und Porträt. Verdichte den Sternenhimmel und verkleinere die Grafikebenen beim Scrollen durch die Projekte.

- Lass mehr Sterne über dem mobilen Einstieg funkeln. Verkleinere die animierten Ebenen um den Dom, die Sternwarte und die Skizzen, damit beim Scrollen weniger Bildteile neu gezeichnet werden müssen.
- Passe die Höhe des Werdegangs nach einem Größenwechsel im nächsten Bild an. Halte die Fußzeile auf schmalen Geräten mittig und den Weg nach oben frei.

- Lass die weiteren Projekte auch auf Touchgeräten langsam durchlaufen. Wischen, die farblich zum Werdegang passende Scrollleiste und die Pausentaste geben jederzeit die Kontrolle zurück.

- Zeige auf Laptopbildschirmen mehr vom Rhein und lass zwischen dem Weg zur Sternwarte und den Projektbildern Platz.

- Zeige vor dem ersten Scrollen in beiden Ansichten nur den Einstieg mit Köln, auch unter der schwebenden Adressleiste in Safari. Schließe die Lücke im Himmel zwischen dem Projektlaufband und dem Bubbles-Verse.

- Lass die Sterne versetzt funkeln, die Galaxie kreisen und einzelne Falten im Polarlicht über den beleuchteten Häusern wandern. Das Teleskop schwenkt gelegentlich in der geöffneten Kuppel. Die Laternen pulsieren zeitversetzt und leuchten bis in den vorherigen Abschnitt.

- Bewege Papierflieger, Drachen, Gipfelfahne und gestrichelte Wege in kurzen Abständen. Gib den Stationen im Werdegang seitlich Platz. Die helle Navigation lässt mehr vom Hintergrund durchscheinen. Sonne und Wolken gehen weich in die Fußzeile über.

- Folge im dunklen Design der Nacht von der Sternwarte über die Galaxie, Papierlaternen und Polarlichter bis zum ersten Zug über den Rhein. Der Maskottchen-Orbit behält seine Höhe, wenn sich die Systemeinstellung für reduzierte Bewegung ändert.

- Wechsle zwischen Deutsch und Englisch im selben Dokument. Porträt, aktuelle Sprungmarke und Farbwahl bleiben beim Umblättern erhalten.

- Verbinde auf dem Handy den Namen, das Porträt und Köln zu einem eigenen Einstieg. Nachts begleitet der Sternenhimmel alle Abschnitte. Tagsüber ziehen Wolken, Heißluftballons und Vögel über die Seite. Planeten und Sterne bleiben der Nacht vorbehalten. Tasse, Lichtpunkte und Sterne lassen sich gemeinsam pausieren.

- Halte beim Maskottchenwechsel Spruch, Geschichte und Folgeabschnitt an ihrer Position. Die Crew erzählt in beiden Sprachen von der Arbeit an TeacherBuddy und dem Drachen über Köln.

- Zeige Porträt und Namen direkt am Spruch. Im Orbit wechseln bei größeren Familien die äußeren Figuren, während die ausgewählte Geschichte stehen bleibt. „The Crew“ stellt die vier am Schreibtisch in einem eigenen Abschnitt vor.

- Nutze den geprüften Dashboard-Feed für Markdown über mehrere Serverinstanzen hinweg. Nach einem Ausfall wartet der erste Abruf ab zehn Sekunden auf den neuen Stand.

- Unterscheide auf Vercel HTML und Markdown im Browsercache für `/de` und `/en`. Prüfe beide Wechselrichtungen mit Chromium.

- Prüfe veröffentlichte Projekte und die Cache-Aktualisierung ohne simulierten Browser.

- Liefere bei einem Dashboard-Ausfall beide Markdown-Profile mit leeren redaktionellen Listen aus. Zurückgezogene Einträge bleiben ausgeblendet.

- Wähle die Maskottchen im Orbit aus und teile ihre Namen als Links. Die Bilder verwenden die passende Sprachfassung des Alternativtexts.

- Lade für Links im Werdegang nur die URL-Prüfung. Die vollständigen Projektschemata bleiben auf dem Server.

- Zeige Ausbildungszeiträume als verstrichene Monate und berufliche Zeiträume einschließlich beider angegebenen Monate. Organisationslinks im Werdegang übernehmen den animierten Linkstil der Website.

- Reserviere beim Laden der Rechtsseiten Platz für Titel, Symbol und Inhalt. Kündige den Seitenwechsel in der aktuellen Sprache an.

- Animiere die Symbole auf Impressum und Datenschutz einmal beim Einblenden. Berücksichtige die Pause auf der Startseite und die Systemeinstellung für reduzierte Bewegung.

- Erzeuge die Navigation auf den Rechtsseiten auch ohne angebundenes Dashboard beim Build. Die HTTP-Prüfung folgt allen App-Links im Impressum in beiden Sprachen.

- Der Browser kann das SVG-Favicon bei weiteren Seitenaufrufen eine Stunde lang wiederverwenden.

- Lade für die Wortmarke und das mitgelieferte Orbit-Bild kleinere WebP-Dateien. Die Originale für Signaturen und andere Ansichten bleiben erhalten.

- Erzeuge die Linkbilder auf Deutsch und Englisch mit `next/og`. Liefere die aktuellen Logos unter den bisherigen PNG-Adressen der Mail-Signatur aus.

- Nenne alle fünf aktiven Apps im Impressum. Zeige pro App passende Datenschutztexte in beiden Sprachen und verwende die gemeinsame Fußzeile.

- Zeige ohne JavaScript alle veröffentlichten Maskottchen und Rollen. Verknüpfe Vorstellung und Kontakt aus `llms.txt` und beschreibe eine eindeutige aktuelle Tätigkeit im öffentlichen Profil.

- Übernimm Ort und Land unter dem Porträt sowie im Markdown aus der jeweiligen Sprachfassung. Die Anschrift im Impressum bleibt separat.
- Zeige veröffentlichte Startseitentexte aus dem Dashboard und biete lokal unter `/{de,en}/empty-preview` eine Vorschau ohne redaktionelle Inhalte an.

- Werdegang, Maskottchen und Projekte kommen gemeinsam aus dem Dashboard. Website und Markdown zeigen dieselbe Sprachfassung. Gehostete Instanzen ohne Verbindung blenden die Bereiche aus.
- Der lokale Entwicklungsserver akzeptiert die automatische Aktualisierung von `website.mrbubbles.test`.

- Die Website lädt freigegebene Projekte auf Deutsch und Englisch aus dem passenden Dashboard. Nach Freigabe und Rücknahme aktualisieren sich HTML und Markdown ohne neues Deployment.

- Website und Dashboard teilen sich die Prüfung für angepinnte und weitere Projekte. Die veröffentlichten Inhalte bleiben unverändert.
- Der Himmel reicht bis hinter die Navigation. Beim Scrollen erhält sie schrittweise ihren Glashintergrund. Die Sternschnuppe fliegt erst beim Wechsel zu den Projekten, auch wenn die Überschrift schon beim Laden sichtbar ist.
- HTML und Markdown bleiben im Cache von Next.js. Gemeinsame Caches dürfen keine Antwort in der falschen Sprache oder im falschen Format ausliefern. Die HTTP-Prüfung deckt auch Crawler, unbekannte Pfade und die Header nach dem Deployment ab.
- Beide Sprachfassungen haben ein strukturiertes Personenprofil, Social Cards und direkt abrufbare Markdown-Alternativen. Suchfreigabe, Sitemap und HTTP-Prüfung sind für die Veröffentlichung vorbereitet.
- Projektziele werden vor der Anzeige geprüft. Die Links enthalten ihre Beschriftung direkt. Navigation und Werdegang laden die Motion-Funktionen gemeinsam, und die Pfeile zeigen bei geöffneten Rollen gleich die richtige Richtung.

- Deutsch und Englisch teilen sich nun die Next.js-Routen unter `/[lang]`. Der Einstieg erkennt die Browsersprache. Ein direkter Aufruf von `/de` oder `/en` hat Vorrang. Beim Wechsel bleibt das Porträt auf gleicher Höhe.
- Feste Texte kommen aus Sprachdateien. Ein separater, nach Sprache getrennter Datenzugriff bereitet die spätere Dashboard-Pflege von Projekten, Maskottchen und Stationen vor. Leere Abschnitte verschwinden auch aus der Navigation.
- Der Werdegang bleibt so hoch wie die ersten drei geschlossenen Stationen. Beim Aufklappen rücken verdeckte Details in der Liste ins Bild. Der Kontaktbereich bleibt stehen.
- Planeten und Monde ziehen vor dem Sternbild weiter, auch wenn der Drache vor ihnen vorbeifliegt.
- Beim Wechsel ins Englische blättert die Seite von rechts nach links, auf dem Weg zurück von links nach rechts. Auch beim freien Scrollen bleibt der aktuelle Abschnitt erhalten. Sprache und Farbmodus zeigen dezente shadcn-Tooltips anstelle der Browserhinweise.
- Über die Erde in der Kopfzeile lassen sich Startseite, Impressum und Datenschutz auf Deutsch und Englisch aufrufen. Direktlinks zu Abschnitten und Maskottchen bleiben beim Wechsel erhalten.
- Unser Mond und die sieben anderen Planeten ziehen in zufälliger Reihenfolge über Köln. Ihre Begleiter kreisen vor und hinter ihnen. Die Kölner Skyline behält bei jeder Fensterbreite ihre Proportionen.
- Das Sternbild Drache leuchtet gelegentlich auf. Wer es aktiviert, ruft einen fliegenden Drachen über den Dom.
- Die Sterne funkeln etwas seltener. Im Bubbles-Verse und beim Kontakt gibt es kleine Vorbeiflüge. Sternschnuppe, Widder und Papierflieger bewegen sich kurz beim Einblenden. Die Pausentaste steuert alle Himmelsabschnitte.
- Den Nach-oben-Pfeil von einer kollidierenden CSS-Klasse gelöst. Im hellen Design erscheint die Wortmarke oben und im Kontaktbereich ohne dunkle Kontur.
- Der Himmel über Köln zeigt nachts Sterne und wechselnde Himmelskörper, morgens Sonne und Vögel. Die Seifenblasen bewegen sich ohne Scrollen. Die gesamte Szene lässt sich pausieren. Kleine Zeichnungen begleiten Projekte, Werdegang und Kontakt.
- Das Logo führt ohne Sprungmarke zur Startseite. Der Nach-oben-Pfeil erscheint früher und trägt auf breiten Bildschirmen eine Beschriftung. Der Footer nennt Catppuccin als Farbinspiration.
- Die Farben wechseln langsamer zwischen Morgen und Abend.
- Die Navigation mit der originalen Wortmarke bleibt beim Scrollen stehen. Die Unterstreichung wandert in beiden Menüs und bei den Maskottchen mit. Der Farbwechsel und die Linkpfeile bewegen sich ruhiger. Externe Websites öffnen in einem neuen Tab.
- Buddy ist bereits beim Laden ausgewählt. Direktlinks öffnen die gewünschte Figur. Die Reihenfolge und die Geschichten stehen in einer gemeinsamen Liste.
- Einstieg, Werdegang und Projekttexte persönlicher formuliert. Beim Umpinnen wechselt die Anzeige automatisch zwischen dem langen Text (111 Zeichen) und dem kurzen Text (47 Zeichen).
- MrBubbles und Manuel Fahrenholz gemeinsam auf der Website vorgestellt. Die mobile Navigation öffnet als seitliches Menü. Ein schwebender Link führt früh zurück nach oben.
- Bis zu vier Projekte nebeneinander angeheftet. It Counts und Faverelay erhielten eigene Illustrationen. Weitere Projekte wechseln ab drei Einträgen zwischen einem pausierbaren Band und einer Liste.
- Die Projekttexte führen direkt zu Buddy, Vaulty und Dotty. Buddy und Dotty haben neue Bildfassungen, das Dashboard-Maskottchen trägt probeweise den Namen Orbit.
- Schriftgrößen, Linkeffekte und den Wechsel zwischen Tag und Nacht angepasst. Reduzierte Bewegung deaktiviert die automatischen Übergänge.
- Eigene Logos, Favicons und Markenicons eingebunden. Der gemeinsame Footer führt zu Impressum und Datenschutzentwurf.
- Buddy, Vaulty, Dotty und das Dashboard-Maskottchen lassen sich einzeln auswählen. Vaulty hat ein neues Titelbild. BookNook wurde aus der Projektliste entfernt.
- Aufklappen und Schließen der Stationen und Rollen animiert. Bei reduzierter Bewegung werden die Inhalte direkt umgeschaltet.
- Kölner Panorama mit wechselbarer Tageszeit, Fotoabzug und mobiler Navigation ergänzt.
- Angeheftete Projekte mit illustrierten Titelbildern vor den Werdegang verschoben. Eingeklappte Stationen zeigen eine Kurzbeschreibung.
- Neue deutschsprachige Website mit Montserrat, Porträt, aufklappbarem Werdegang, priorisierten Projekten und direktem Kontakt.
- Gemeinsame Monorepo-Presets und Tests für Werdegang und Projektdarstellung eingebunden.
