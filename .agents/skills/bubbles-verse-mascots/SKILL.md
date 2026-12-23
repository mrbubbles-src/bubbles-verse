---
name: bubbles-verse-mascots
description: Entwirf, prüfe oder verfeinere Maskottchen, App-Logos, Wortmarken und Favicons im Bubbles-Verse. Nutze diesen Skill für neue Geschwister von Buddy, Vaulty, Dotty und Orbit sowie für Änderungen an ihren Motiven oder am persönlichen MrBubbles-Logo. Er enthält die Bildreferenzen, Figurenstimmen, Exportziele und Prüfungen für neue Chats.
---

# Die Maskottchen im Bubbles-Verse

Die Figuren sind Geschwister. Jede hilft bei einer anderen Aufgabe. Buddy war Manuels erstes rundum gelungenes Maskottchen und ist die wichtigste Stilreferenz. Die anderen dürfen ganz anders aussehen.

## Zuerst die Originale ansehen

Arbeite vom Repository-Stamm aus. Öffne mindestens Buddys Logo und die zur Aufgabe passende Figur und Wortmarke in einer Bildansicht. Verwende die Originale als visuelle Referenzen, wenn du ein Bildwerkzeug einsetzt. Prüfe bei geänderten Pfaden die Assets in der jeweiligen App.

| Figur  | Rolle und Merkmale                                                                                                                                  | Originale                                                                                                                                                                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Buddy  | Hilft Lehrkräften, z. B. beim Auslosen. Buch, Brille, Doktorhut mit Apfel, Stift und Klemmbrett. „Wer möchte denn mal?“                             | [Figur](../../../apps/teacherbuddy/public/images/teacherbuddy-icon-transparent.png) · [TeacherBuddy](../../../apps/teacherbuddy/public/images/teacherbuddy-logo.png)                 |
| Vaulty | Bewahrerin des Wissens. Violetter Tresor mit goldenem Schlüssel und kleinem Buch. „Das hast du doch schon mal gelöst.“                              | [Figur](../../../apps/the-coding-vault/public/images/vaulty.png) · [The Coding Vault](../../../apps/the-coding-vault/public/images/homelogo.png)                                     |
| Dotty  | Eigentlich Dotbert. Ruhiger, freundlicher Mutmacher. Kleine weiche gelbe Figur, sanfter Blick, Lichtpunkt. „Doch. Das zählt.“                       | [Figur](../../../apps/it-counts/public/images/dotty.webp) · [It Counts](../../../apps/it-counts/public/images/it-counts-logo.png)                                                    |
| Orbit  | Behält im Dashboard den Überblick und bringt Beiträge zur richtigen App. Violette Kugel mit Sternen, Brille, kleinerer Kugel und Buddys Klemmbrett. | [Figur](../../../apps/dashboard/public/images/icon/bubbles-verse-dashboard-icon.png) · [Dashboard](../../../apps/dashboard/public/images/logo/bubbles-verse-dashboard-logo-full.png) |

[MrBubbles](../../../apps/website/public/images/bubbles-icon.webp) steht für Manuel selbst. Seine [Wortmarke](../../../apps/website/public/images/bubbles-logo-full.webp) lautet exakt `mrbubbles-src`. Brille, Bart und Haarform gehören zum Porträt. Die [Website-Beispiele](../../../apps/website/data/mascots.ts) zeigen die bisherigen Stimmen auf Deutsch und Englisch.

## Entwerfen

1. **Aufgabe klären.** Beschreibe eine typische Situation, in der die App hilft. Leite daraus ein eigenes Objekt, eine Haltung und einen kurzen Satz ab. Nimm das Briefing aus dem aktuellen Chat. Frage nur nach fehlenden Entscheidungen, die den Entwurf wirklich ändern.
2. **Silhouette festlegen.** Bei einer neuen Figur zwei unterscheidbare Grundformen skizzieren, wenn die Richtung noch offen ist. Die Figur muss als kleines Icon erkennbar bleiben. Bei einer Überarbeitung vorhandene Identität, Proportionen, Farbverteilung und charakteristische Requisiten erhalten. Kein Geschwister braucht automatisch Buch, Brille oder Hut.
3. **Familienähnlichkeit ausarbeiten.** Runde Formen, lebendiger Blick mit großen dunklen Augen und hellen Reflexen, warme pflaumenfarbene Kontur, helle Kanten und sparsame Schatten. Creme, Apricot, Koralle und Flieder verbinden die Motive. Wähle eine eigene Hauptfarbe. Zeige die Aufgabe durch eine klare Geste oder ein Requisit. Kleine Sterne dürfen Akzente setzen.
4. **Schrift getrennt prüfen.** Figur links, kompakter Schriftzug rechts. Kräftige, weiche Buchstaben, offene Innenräume, dezente Tiefe und gut lesbare helle sowie korallfarbene Flächen. Übernimm den exakten Produktnamen. Prüfe die Buchstaben einzeln. Nutze das gezeichnete Original als Vorlage. Montserrat ist die Schrift der Website, die Wortmarke ist separat gestaltet.
5. **Konzept und Veröffentlichung trennen.** Bei einer Entwurfsfrage zuerst Vorschauen liefern. Bestehende Originale erhalten. Nur beauftragte Änderungen übernehmen und keine Entwürfe versehentlich veröffentlichen.

## Anliefern und prüfen

- Lege die benötigten Varianten in der zuständigen App ab. Unterscheide freigestellte Figur, horizontales Logo und vereinfachtes quadratisches Icon. Hintergrund wirklich transparent halten, keine Schachbrettgrafik oder große Außenränder. Für kleine Icons Details reduzieren. Das Seitenverhältnis erhalten.
- Prüfe in Hell und Dunkel auf Säume, zugelaufene Buchstaben und Kontrast. Kontrolliere das Icon bei 16 und 32 Pixeln und die Wortmarke in der echten Navigation. Prüfe die verwendeten `app/icon*`, `apple-icon`, Favicon- und Manifest-Dateien der betreffenden App. Nur tatsächlich benötigte Varianten exportieren.
- Bei einer Änderung am persönlichen Logo den Zuschnitt und den Hellmodus in [Wordmark](../../../apps/website/components/wordmark.tsx) prüfen. Die Signaturpfade `/srcicon.png` und `/logo-og.png` müssen erhalten bleiben.
- Für [Linkvorschauen](../../../packages/social-cards/README.md) nach Assetwechsel Dev-Server neu starten und das 1200 × 630 große Bild auch verkleinert prüfen. Bei UI-Änderungen die echten Ansichten am Handy und Desktop testen.
- Die Website erhält neue Geschwister über **Dashboard → Website → Maskottchen**. Stabile ID und Projektverknüpfungen bewahren. Name, Bild, Satz und Geschichte in den passenden Sprachen vorbereiten. Prüfe die [aktuellen Feldgrenzen](../../../packages/website-content/src/sections.ts) und nutze den Upload der richtigen Umgebung. Die vier lokalen Beispielbilder sind kein Limit für neue Figuren.
- Bei einer neuen App den [Datenschutz vor Veröffentlichung](../../../docs/contracts/app-notices.md) und den [gemeinsamen Footer](../../../packages/footer/README.md) mit einplanen.

## Beispiele für einen neuen Chat

- „Nutze $bubbles-verse-mascots für die private Rezeptesammlung. Zeig mir zwei unterschiedliche Figuren, die beim Wiederfinden eines Familienrezepts helfen. Erst mal nur Entwürfe.“
- „Nutze $bubbles-verse-mascots und prüfe Dotty im Favicon. Behalte seine ruhige Mimik bei. Zeig mir das Ergebnis bei 16 und 32 Pixeln neben dem bisherigen Icon.“
