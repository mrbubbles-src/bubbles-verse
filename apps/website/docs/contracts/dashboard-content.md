# Website-Inhalte aus dem Dashboard

## Heutiger Stand

Die URL legt die Sprache fest. Die Website liest die Bedienoberfläche aus `i18n/de.json` oder `i18n/en.json`. [getWebsiteContent(language)](../../data/website-content.ts) liefert getrennt davon die drei sortierten Listen `projects`, `mascots` und `career` in genau dieser Sprache. Die lokalen Daten bleiben bis zur Umstellung die Quelle der veröffentlichten Website. Nur der Dev-Server zeigt die beiden Beispielprojekte.

Im Dashboard können Owner bereits [Projekttexte entwerfen](../../../dashboard/docs/development/project-texts.md). Der Entwurf bleibt im Tab. Dashboard und Website zählen sichtbare Zeichen mit [denselben Regeln](../../../../packages/website-content/README.md).

Das [Dashboard](../../../dashboard/docs/design/calm-creative-dashboard-visual-spec.md#portfolio) hat bereits [Module und Inhalte](../../../dashboard/drizzle/db/schema.ts) mit Entwurfs- und Veröffentlichungsstatus. Für die Website fehlen noch die vollständige Projektverwaltung, das Datenbankschema, der Lesezugriff und die Benachrichtigung nach einer Veröffentlichung.

## Vorschlag für die Anbindung

Eine gemeinsame ID hält Reihenfolge, Beziehungen, Links und Bilder über beide Sprachen hinweg zusammen. Pro Inhalt und Sprache gibt es einen eigenen Textstand. Das Dashboard kann so eine englische Fassung bearbeiten, während die zuletzt veröffentlichte Fassung sichtbar bleibt. Fehlt für eine Sprache jede Veröffentlichung, fällt nur dieser Eintrag weg. Sind alle Einträge einer Rubrik leer, entfallen auch die zugehörigen Sprungziele in Menü und Einstieg.

| Inhalt                               | Gemeinsam                                                                                               | Pro Sprache                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Projekt](../../data/projects.ts)    | ID, Titel, Sortierung, optional Bild, Live-Link, GitHub-Link, Pin und `mascotId`                        | `featuredDescription` bis 111 und `shortDescription` bis 47 sichtbare Zeichen |
| [Maskottchen](../../data/mascots.ts) | Stabile Anker-ID, Name, Bild und Reihenfolge                                                            | Spruch und Geschichte                                                         |
| [Werdegang](../../data/career.ts)    | Station mit ID und Reihenfolge, bei Organisationen auch Rollen mit eigenen IDs und bekannten Zeiträumen | Kurzfassung, Rollenbezeichnungen, Beschreibungen und persönliche Notizen      |

- Beim Veröffentlichen serverseitig alle Verknüpfungen, Bildquellen und URLs prüfen. Die beiden Projekttexte zählen einschließlich Leerzeichen und eingesetztem Namen in `{mascot}`. Auch beim Umbenennen und Entfernen einer Figur die betroffenen Texte prüfen. Ohne veröffentlichte Figur erscheint der Projekttitel. Bis zu vier Projekte werden angeheftet.
- Buddy bleibt die erste Figur. Die vier Plätze bleiben wie bisher. Ab einer fünften Figur kann Orbit in der Mitte bleiben und die anderen könnten ihn umkreisen. Das ist eine Gestaltungsidee für später. Die Auswahl muss auch per Tastatur und ohne Bewegung funktionieren.
- Bei einer persönlichen Station wie der ehrenamtlichen Unterstützung in der Familie braucht es weder Arbeitgeber noch Rollen. Die ersten drei geschlossenen Stationen bestimmen die sichtbare Höhe. Weitere Einträge sind in derselben Liste scrollbar.

## Veröffentlichen ohne erneutes Deployment

1. Im Dashboard Schreibberechtigung prüfen und den Sprachstand validieren. Erst nach erfolgreicher Transaktion die betroffenen Dashboard-Tags über `updateTag` in der Server Action invalidieren. Entwürfe bleiben intern.
2. Die Website liest über ihren Server nur freigegebene Felder und die gewünschte Sprachfassung. `editorContent`, Sitzungen und Entwürfe gelangen weder an den Browser noch in den öffentlichen Cache. Die Zuordnung zu `content_items` und den sprachabhängigen Daten bleibt hinter `getWebsiteContent`.
3. Dashboard und Website laufen getrennt. Nach Veröffentlichung, Rücknahme oder Löschen benachrichtigt das Dashboard die Website über einen authentifizierten Serveraufruf. Der künftige Route Handler prüft die Nachricht und leitet das Tag selbst ab. `revalidateTag('website:content:en', { expire: 0 })` erneuert beispielsweise nur Englisch. Bei gemeinsam genutzten Feldern gilt `website:content` für beide Sprachen. Fehlgeschlagene Benachrichtigungen erneut zustellen.
4. Zum Umstieg die echten lokalen Einträge in beiden Sprachen übernehmen und die Vorschau gegen die veröffentlichten Seiten prüfen. Eine bewusst leere Liste bleibt leer. Die Website darf nach einer Rücknahme keine Beispieldaten nachladen.

Die aktuelle Cache-Laufzeit in Sekunden ist `stale: 60`, `revalidate: 300`, `expire: 3600`. Sie regelt das erneute Lesen der Quelle. Änderungen an den heutigen lokalen Dateien erfordern weiterhin einen Build.
