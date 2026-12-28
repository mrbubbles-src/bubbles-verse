# Database Access

`@bubbles/database-access` enthält kleine, app-neutrale Helfer für serverseitigen Datenbanktransport in Bubblesverse-Apps.

Das Paket teilt die HMR-sichere Postgres.js-Client-Erzeugung mit konservativen Timeout-Defaults und die Auswahl der Datenumgebung. App-Schemas, Drizzle-Relations, Autorisierung, RLS-Policies und Business-Queries bleiben bewusst in den Apps.

Jeder nicht leere App-Schlüssel erhält einen eigenen Client, auch `constructor` und `__proto__`. Beim Hot Reload übernimmt der Cache die bereits offenen Clients.

`options.max` begrenzt die Verbindungen pro Client. Dashboard und Vault setzen `max_pipeline: 1`, damit beim Transaction Pooler nur eine Anfrage pro Verbindung auf eine Antwort wartet. `connect_timeout`, `queue_timeout`, `query_timeout` und `cancel_timeout` gelten in Sekunden jeweils für Aufbau, Warten im Pool, einzelne Abfragen und Abbruch. Sie setzen keine gemeinsame Frist für die gesamte Transaktion. Nach Änderungen an den Optionen den lokalen Prozess neu starten.

## Umgebung auswählen

`applicationStage(process.env)` aus `@bubbles/database-access/environment` liefert auf dem lokalen Entwicklungsserver `development` und auf dem Vercel-Produktionsziel `production`. Für Previews, eigene Vercel-Ziele, lokale Produktionsbuilds und widersprüchliche Angaben liefert die Funktion `null`. In diesem Fall darf die App keine Entwicklungs- oder Produktionsdaten aus einem Ersatzschema laden.

Nur die Serverumgebung übergeben. Die App wählt das passende [Schema und die Rolle](../../docs/contracts/application-data.md) aus festen Zuordnungen und prüft die Berechtigungen separat.
