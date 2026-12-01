# Supabase Access

`@bubbles/supabase-access` enthält kleine, app-neutrale Supabase-Helfer für
Bubblesverse-Apps.

Aktuell teilt das Paket nur Cookie-Optionen und den optimistischen
Supabase-Session-Cookie-Check für Next.js-Proxies. App-spezifische
Autorisierung, Allowlisten, Projektmitgliedschaften, Redirect-Regeln,
RLS-Policies und Queries bleiben bewusst in den Apps.

`getSupabaseAuthCookieOptions` setzt eine gemeinsame Cookie-Domain für direkte
Subdomains von `mrbubbles.test` und `mrbubbles-src.dev`. Auf anderen Hosts,
auch IP-Adressen und Vorschau-Deployments, setzt der Browser das Cookie nur
für den aktuellen Host. Eine explizite `cookieDomain` hat Vorrang und eignet
sich für eine weitere von der Anwendung kontrollierte Domain.

Der Proxy erkennt `sb-<projekt>-auth-token` und nummerierte Chunks, etwa
`sb-<projekt>-auth-token.0`. Der PKCE-Codeverifier kann bereits vor dem Login
vorliegen. Die verbindliche Sitzungsprüfung erfolgt in der Anwendung.
