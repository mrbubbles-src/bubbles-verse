# Project texts

An owner opens **Website → Projekttexte** at `/website/project-texts`. German and English drafts share the project name and notes. Edit either description by hand, or request suggestions and apply one field at a time. Replacing a nonempty field requires confirmation. Copy the text before leaving the page. Drafts and suggestions live only in component state. There is no save, publication or write to the Website database.

Both apps use [the same copy rules](../../../../packages/website-content/README.md). Write the mascot name in full in this editor. If the browser blocks clipboard access on the local HTTP origin, **Kopieren** selects the text for manual copying.

## Access and billing

Dashboard sign-in still uses GitHub and Supabase. A ChatGPT grant confers no Dashboard rights. The [server access policy](../../lib/project-texts/access.ts) selects at most one source. The [POST endpoint](../../app/api/project-texts/route.ts) checks the exact configured origin, current session, Dashboard access, owner role and identity again on every action. Another owner cannot use the configured person's key. A stale tab cannot change the billing source.

| Runtime                                                                        | Optional suggestions                        |
| ------------------------------------------------------------------------------ | ------------------------------------------- |
| Local `next dev` on loopback                                                   | The verified owner's personal ChatGPT plan  |
| Vercel Production on the configured HTTPS host                                 | The pinned owner's dedicated OpenAI API key |
| Preview, custom environments, local production builds or missing configuration | Disabled                                    |

The panel starts closed. Opening it checks connection and model availability. Only **Vorschläge erstellen** sends the title, notes, target language and copy instructions to OpenAI using the selected model. The Responses API request uses streaming and `store: false`. The client makes no automatic retries and sends no existing draft, chat history or tools. Only complete, validated pairs can be applied. There is no provider fallback.

## Local development

1. Run [the normal Dashboard dev server](../../README.md#run-locally) on this computer. Use `NEXT_PUBLIC_APP_URL=http://dashboard.mrbubbles.test:3004` with the hostname pointing to `127.0.0.1`. The browser and listener must run on the same host. Do not expose the dev server through a tunnel.
2. Set `DASHBOARD_AI_OWNER_ID` to the owner's Supabase Auth UUID or use exactly one `GITHUB_OWNER_ALLOWLIST` entry matching the verified GitHub identity. An explicit UUID takes precedence. Remove hosted Vercel environment flags from the local process. No API key is needed.
3. Choose **KI-Vorschläge einblenden → Continue with ChatGPT**. Authorize plan usage in the new tab, then choose **Verbindung prüfen**. The first successful connection explains how to [manage usage](https://chatgpt.com/settings/usage). Review the selected model before requesting text.
4. Choose **Verbindung trennen** before switching to another account. The profile chooser can reuse a previous registration. The server verifies the selected profile again before inference.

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

## Verification

Run `bun run test:run` in `apps/dashboard`. The OAuth tests use a temporary home, a real loopback socket and simulated provider responses. The tests exercise credential rotation, stale tabs, access isolation, model and length validation, and switching languages without another inference request. No personal sign-in or paid request is needed.
