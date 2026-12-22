# Website-Inhalte aus dem Dashboard

## Datenquellen

Die URL legt die Sprache fest. Die Bedienoberfläche kommt aus `i18n/de.json` oder `i18n/en.json`. [getWebsiteContent](../../data/website-content.ts) liefert unabhängig davon die drei Listen für Projekte, Maskottchen und Werdegang. Änderungen an Projekten laufen über die [Projektverwaltung im Dashboard](../../../dashboard/docs/development/website-projects.md). Die Auswahl der Maskottchen und der Werdegang nutzen weiterhin die lokalen Dateien.

Ohne `WEBSITE_PROJECTS_ENABLED=1` verwendet die Website die gebündelten Projekte. Nur diese lokale Variante darf die beiden Beispielprojekte ergänzen. Mit aktivierter Anbindung gilt die Antwort des Dashboards. Eine leere Liste blendet die Projekte einschließlich der zugehörigen Verlinkungen aus. Bei einem Fehler bleiben die übrigen Abschnitte sichtbar. Der nächste Abruf versucht nach zehn Sekunden erneut, ohne zurückgezogene Projekte aus lokalen Daten wiederherzustellen.

## Veröffentlichen ohne erneutes Deployment

Beide Apps laufen eigenständig. Hinterlege die Werte aus [der Beispielkonfiguration](../../.env.example) pro Umgebung. Die Website erhält nur den gemeinsamen Serverschlüssel der jeweiligen Umgebung und den öffentlichen Cloudnamen. Datenbankzugang und Cloudinary-Signatur bleiben im Dashboard.

1. Das Dashboard speichert beide Texte und Sprachen im Entwurf. Die Website sieht bis zur ausdrücklichen Veröffentlichung weiterhin den vorherigen Stand.
2. [Der Server](../../data/published-projects.ts) ruft die freigegebenen Felder für die angefragte Sprache ab. Er prüft Sprache, Umgebung, Datenform und Bildquelle. Lokale Entwicklung nutzt `website_dev`, Vercel Production nutzt `website_prod`. Weder Browser noch Preview bestimmen den Bereich.
3. Das Dashboard veröffentlicht beide Sprachfassungen zusammen oder zieht sie zurück. Es benachrichtigt danach den [festen Endpunkt](../../app/api/projects/revalidate/route.ts). Dieser prüft Schlüssel und Umgebung und verwirft den Cache für `website:content`. Der nächste Abruf von HTML oder Markdown holt den neuen Stand.
4. Bei einer fehlgeschlagenen Benachrichtigung kann das Dashboard die Aktualisierung erneut anstoßen. Regulär prüft die Website den Stand nach 300 Sekunden und verwirft den Cache nach 3600 Sekunden.

## Felder und weitere Ausbaustufen

| Inhalt                               | Gemeinsam                                                                                               | Pro Sprache                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Projekt](../../data/projects.ts)    | ID, Titel, Sortierung, optional Bild, Live-Link, GitHub-Link, Pin und `mascotId`                        | `featuredDescription` bis 111 und `shortDescription` bis 47 sichtbare Zeichen |
| [Maskottchen](../../data/mascots.ts) | Stabile Anker-ID, Name, Bild und Reihenfolge                                                            | Spruch und Geschichte                                                         |
| [Werdegang](../../data/career.ts)    | Station mit ID und Reihenfolge, bei Organisationen auch Rollen mit eigenen IDs und bekannten Zeiträumen | Kurzfassung, Rollenbezeichnungen, Beschreibungen und persönliche Notizen      |

- Das Dashboard prüft beim Veröffentlichen Texte, Bildquellen und URLs. Die beiden Projekttexte zählen einschließlich Leerzeichen und eingesetztem Namen in `{mascot}`. Auch beim Umbenennen und Entfernen einer Figur die betroffenen Texte prüfen. Ohne veröffentlichte Figur erscheint der Projekttitel. Bis zu vier Projekte werden angeheftet.
- Buddy bleibt die erste Figur. Die vier Plätze bleiben wie bisher. Ab einer fünften Figur kann Orbit in der Mitte bleiben und die anderen könnten ihn umkreisen. Das ist eine Gestaltungsidee für später. Die Auswahl muss auch per Tastatur und ohne Bewegung funktionieren.
- Bei einer persönlichen Station wie der ehrenamtlichen Unterstützung in der Familie braucht es weder Arbeitgeber noch Rollen. Die ersten drei geschlossenen Stationen bestimmen die sichtbare Höhe. Weitere Einträge sind in derselben Liste scrollbar.
