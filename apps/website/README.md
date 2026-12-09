# Persönliche Website

Deutsche Startseite mit Werdegang, Projekten und direktem Kontakt. Vom Monorepo-Root aus starten:

```sh
bun install
bun run --filter website dev
```

Die lokale Adresse ist http://localhost:3000. Die App verwendet die gemeinsamen ESLint-, TypeScript-, PostCSS- und UI-Pakete. Montserrat wird mit der App ausgeliefert. Für diese Startseite sind keine Umgebungsvariablen erforderlich.

## Inhalte

- `data/career.ts` enthält Organisationen und Rollen. Die Texte sind Entwürfe. Der Werdegang verwendet [Work Experience von Chánh Đại](https://chanhdai.com/components/work-experience-component), als shadcn-Registry-Quellcode mit zugehörigem Icon und [MIT-Lizenz](components/career/LICENSE). Lokal ergänzt sind aufklappbare Organisationen, deutsche Beschriftungen und die Anzeige einer aktuellen Rolle ohne bekanntes Startdatum.
- `data/projects.ts` steuert Projekte und Reihenfolge. Ein numerisches `pin` hebt ein Projekt hervor. Kleinere Zahlen erscheinen zuerst. `live`, `github` und `image` sind unabhängig optional. Ohne verfügbares Bild erscheint ein Platzhalter.
- Bilder liegen in `public/images/`. Das bisherige Favicon dient bis zum neuen Logo als Platzhalter. Der Einstieg, die Auswahl der Projekte und die Kontaktgestaltung können vor der Veröffentlichung weiter überarbeitet werden.

## Prüfen

```sh
bun run --filter website lint
bun run --filter website typecheck
bun run --filter website test:run
bun run --filter website build
```
