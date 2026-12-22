# @bubbles/ai

Shared code for authenticated, single-purpose text features. Each app owns its sign-in, authorization, feature inputs and result validation. Importing the package grants no access to an account.

| Export               | Responsibility                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bubbles/ai/models` | Serializable model options, reasoning levels and selection checks. An explicit provider catalog takes precedence.                                                                                                   |
| `@bubbles/ai/server` | Server-only `runTextTask` accepts one explicit credential and a parser. It sends a bounded text request with no tools, storage, retries or fallback. Only API requests use the supplied structured response format. |
| `@bubbles/ai/usage`  | Counts reported tokens and estimates standard text costs in integer billionths of a US dollar. Unknown measurements stay null.                                                                                      |

The server holding the key must verify the caller, app, allowed action and billing source for every request. Never pass a browser-supplied credential, arbitrary prompt, model list or user ID through to the provider. Keep prompts and response content out of usage records. The package reads no secret from the environment.

Only the Dashboard calls the provider today. A future app can authorize its own users and call a purpose-specific Next.js endpoint on the deployment that holds the key. It needs an independently verified caller and budget policy there. Dashboard access is unrelated. Do not expose a generic completion endpoint or copy this key into every deployment.

Run `bun run test run`, `bun run typecheck` and `bun run lint` here. The [Dashboard integration tests](../../apps/dashboard/__tests__/lib/project-texts/generate.test.ts) exercise the provider stream without live requests.
