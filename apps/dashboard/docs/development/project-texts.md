# Project texts

Open **Website → Projekte** at `/website/project-texts`. Select a project or **Neues Projekt**, then expand **Textvorschläge mit Orbit** for optional writing assistance. Manual editing works independently. Apply one field in the current language or both languages together. Confirm replacements before overwriting existing text. [Saving a project](website-projects.md) persists the chosen fields. Notes and unapplied suggestions stay in the tab. When the project connection is disabled, the standalone text tool remains available with no persistence.

Both apps use [the same copy rules](../../../../packages/website-content/README.md). In a managed project, select a mascot and use `{mascot}` to link its name. In the standalone tool write the full name. If the browser blocks clipboard access on the local HTTP origin, **Kopieren** selects the text for manual copying.

## Translating a draft

Start in the source language. Select the translation action in a project, homepage texts, mascot or career entry. For a career entry, select the organization or an individual role. Choose the populated fields to send, then press **Übersetzung anfordern**. Only this action sends the chosen source fields, direction, topic and optional mascot name length to the selected model. The [translation contract](../../lib/project-texts/translation.ts) limits the allowed fields per topic. A response must return the same fields, preserve mascot links and fit the target limits.

Compare the translation with the current target text before applying it. The editor updates only the selected fields in the other language. Saving or publishing is a separate action. The private usage history counts translations separately from suggestions and contains no draft text.

## Access and billing

Dashboard sign-in still uses GitHub and Supabase. A ChatGPT grant confers no Dashboard rights. The [server access policy](../../lib/project-texts/access.ts) allows only sources explicitly configured for this runtime. Each request must name one permitted source. No provider failure can trigger a request to another provider. The [POST endpoint](../../app/api/project-texts/route.ts) checks the exact configured origin, current session, Dashboard access, owner role and identity again on every action. Another owner cannot use the configured person's key. A stale tab cannot change the billing source.

| Runtime                                                                        | Optional suggestions                                                               |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Local `next dev` on loopback                                                   | Local API first when enabled, or the owner's local ChatGPT plan by explicit choice |
| Vercel Production on the configured HTTPS host                                 | The pinned owner's dedicated OpenAI API key                                        |
| Preview, custom environments, local production builds or missing configuration | Disabled                                                                           |

The panel starts closed. Opening it checks connection and model availability. Only **Vorschläge erstellen** sends the title and notes to OpenAI. A short [English instruction](../../lib/project-texts/generate.ts) asks for two paired German and English variants, correct umlauts and ß, and the same facts in each language. Existing drafts, conversation history and tools stay out of the request. Streaming uses `store: false` and zero automatic retries.

Each result must have a long and short text in each language. The server validates all four texts against the shared limits of 111 and 47 visible characters. An overlong translation invalidates its whole variant. The editor keeps the selected variant when switching languages. Reviewing, copying and applying suggestions make no additional model calls.

## Models and reasoning

The [shared picker](../../../../packages/ai-ui/README.md) shows the connected account's visible models in [OpenAI's catalog order](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference). The local ChatGPT source starts on `gpt-6-luna` when available. Both API environments follow their configured model order. Both prefer low reasoning effort if offered. **Modellstandard** omits the parameter.

The [capability check](../../../../packages/ai/src/models.ts) prioritizes explicit catalog levels. If the catalog omits them, the Dashboard uses [documented Responses API levels](https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort) for known IDs. Unknown models without levels keep the provider default. The endpoint checks both choices again before sending anything. A higher effort can consume more of the output allowance.

## Local development

1. Run [the normal Dashboard dev server](../../README.md#run-locally) on this computer. Use `NEXT_PUBLIC_APP_URL=http://dashboard.mrbubbles.test:3004` with the hostname pointing to `127.0.0.1`. The browser and listener must run on the same host. Do not expose the dev server through a tunnel.
2. Set `DASHBOARD_AI_OWNER_ID` to the owner's Supabase Auth UUID or use exactly one `GITHUB_OWNER_ALLOWLIST` entry matching the verified GitHub identity. An explicit UUID takes precedence. Remove hosted Vercel environment flags from the local process. No API key is needed.
3. Optionally enable API billing by setting `DASHBOARD_LOCAL_OPENAI_MODELS` in the ignored Dashboard `.env.development.local`. The first ID is selected by default. Choose models available to that key. The server reads only `OPENAI_API_KEY` from the repository root `.env.local` on an authorized local API action. No deployment variable or shell key is a substitute. Remove the local model list to disable the local API. Keep local and production credentials separate.
4. Choose **KI-Vorschläge einblenden**, then **ChatGPT-Abo** if both sources are enabled, and **Continue with ChatGPT**. Authorize plan usage in the new tab, then choose **Verbindung prüfen**. The first successful connection explains how to [manage usage](https://chatgpt.com/settings/usage). Review the selected model before requesting text.
5. Choose **Verbindung trennen** before switching to another account. The profile chooser can reuse a previous registration. The server verifies the selected profile again before inference.

The [local OAuth client](../../lib/project-texts/local/connection.ts) follows [OpenAI's registration flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in). A one-use listener binds to `127.0.0.1` on a random port for at most ten minutes. The flow verifies state, PKCE, the signed identity, nonce, client and plan scopes. A reload during consent may require a new attempt.

Each owner has a protected file at `~/.config/bubbles-verse/dashboard-chatgpt/<user-uuid>.json`. Directory permissions are `0700` and files are `0600`. Credentials are stored in plaintext under the OS user account. Keep this directory private and out of shared backups. Sign-out attempts remote revocation, clears local tokens and keeps host and profile identifiers for reuse. If revocation cannot be confirmed, disconnect the app in ChatGPT settings. After a crash, check that all local Dashboard processes have stopped before removing a leftover `.json.lock` file.

## Vercel Production

Use the Dashboard project’s **Production** scope only. Keep the existing `NEXT_PUBLIC_APP_URL` on the canonical HTTPS origin. Vercel must expose `VERCEL_ENV=production`. Configure these server-side values and redeploy when ready.

| Variable                   | Value                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `DASHBOARD_AI_OWNER_ID`    | Personal Supabase Auth user UUID. A Dashboard owner role is also required.                                         |
| `DASHBOARD_OPENAI_MODELS`  | Comma-separated supported Responses API model IDs. The first valid entry is the default.                           |
| `DASHBOARD_OPENAI_API_KEY` | Dedicated, restricted project key for the Responses API. Keep it out of client code, previews and local env files. |

Before enabling the key, set a [hard spend limit](https://developers.openai.com/api/docs/guides/spend-limits) with a margin for delayed enforcement. Alerts alone cannot stop traffic. Each API request limits the title to 100 and notes to 1,200 UTF-16 code units, with at most 1,400 output tokens. These bounds cannot guarantee a dollar amount. The app does not read the balance of [subscription credits](https://developers.openai.com/api/docs/guides/chatgpt-api-credits). Paid API usage may follow exhausted credits. Remove the key and redeploy to return to manual editing. Revoke a compromised key directly with OpenAI.

See [private usage](ai-usage.md) for receipts, cost estimates and setup. API suggestions use [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) with length limits and the same final validation as local plan suggestions.

## Verification

Run `bun run test:run` in `apps/dashboard`. The OAuth tests use a temporary home, a real loopback socket and simulated provider responses. The tests exercise credential rotation, stale tabs, access isolation, model and length validation, and switching languages without another inference request. No personal sign-in or paid request is needed.
