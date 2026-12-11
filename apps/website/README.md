# Persönliche Website

Die deutsche Startseite zeigt das Porträt, die Projekte, die Maskottchen des Bubbles-Verse, den Werdegang und direkte Kontaktlinks.

## Start im Monorepo-Root

```sh
bun install
bun run --filter website dev
```

Die lokale Adresse ist http://localhost:3000. Die App verwendet die gemeinsamen ESLint-, TypeScript-, PostCSS- und UI-Pakete. Montserrat wird mit der App ausgeliefert. Für diese Startseite sind keine Umgebungsvariablen erforderlich.

## Inhalte

- `data/career.ts` enthält Organisationen und Rollen. Der Werdegang verwendet [Work Experience von Chánh Đại](https://chanhdai.com/components/work-experience-component) als shadcn-Registry-Quellcode mit zugehörigem Icon und [MIT-Lizenz](components/career/LICENSE). Organisationen und Rollen lassen sich unabhängig aufklappen. Die Übergänge nutzen die Größenangaben der [Base-UI-Panels](https://base-ui.com/react/components/collapsible) und respektieren reduzierte Bewegung. Die ehrenamtliche Unterstützung in der Familie steht separat in `app/page.tsx`.
- `data/projects.ts` steuert Projekte und Reihenfolge. Ein numerisches `pin` hebt ein Projekt hervor. Kleinere Zahlen erscheinen zuerst. `live`, `github` und `image` sind unabhängig optional. Ohne verfügbares Bild erscheint ein Platzhalter.
- Die Projektliste bleibt zunächst lokal. Für das [geplante Dashboard-Modul](../dashboard/docs/design/calm-creative-dashboard-visual-spec.md#portfolio) soll die Website später nur veröffentlichte Projekte aus der Datenbank über die bestehende `items`-Schnittstelle anzeigen. Pin-Reihenfolge, optionale Links und Bildersatz bleiben erhalten.
- `components/mascot-family.tsx` stellt Buddy (TeacherBuddy), Vaulty (The Coding Vault), Dotty (eigentlich Dotbert, It Counts) und das noch namenlose Dashboard-Maskottchen als Geschwister vor. Klick, Berührung oder Pfeiltasten wechseln den Text. Die Illustrationen liegen in `public/images/mascots/`.
- Die Original-Wortmarke und das Profilbild liegen in `public/images/`. Die Favicons und das Manifest liegen direkt in `app/`, die Manifestbilder in `public/`. Die Kölner Panoramen, Vaultys Neugestaltung und die beiden Projekttitelbilder sind KI-generiert.

## Kontakt und Veröffentlichung

`@bubbles/footer` verlinkt auf `/de/impressum` und `/de/datenschutz`. Diese Pfade verwenden auch die anderen Apps. Das Impressum enthält die für die Vorschau bestätigte Adresse und Telefonnummer aus der bisherigen Website. Vor Veröffentlichung die Kontaktdaten nochmals prüfen und den Datenschutzentwurf um das tatsächliche Hosting, die Empfänger, Rechtsgrundlagen und Speicherfristen ergänzen. Die Texte sind keine rechtliche Freigabe.

## Darstellung

Die Seite startet mit dem Kölner Abendbild. Der Schalter im Kopfbereich wechselt zwischen Abend und Morgen. `@bubbles/theme` speichert die Auswahl unter `website-theme` im lokalen Browserspeicher. `app/globals.css` definiert Farben, Navigation und Einstieg, `app/logbook.css` die Abschnitte ab den Projekten.

## Prüfen

```sh
bun run --filter website lint
bun run --filter website typecheck
bun run --filter website test:run
bun run --filter website build
```
