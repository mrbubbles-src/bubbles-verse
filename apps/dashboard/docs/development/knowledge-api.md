# Vault API and MCP

These optional endpoints run inside the Dashboard. They require the [separate agent login](knowledge-spaces.md#personal-connections), the configured Dashboard origin and an individual bearer credential from this environment. No existing app key, Supabase cookie or anonymous website session grants access. Previews and missing agent database configuration have no active endpoint. No tool manages membership, credentials, reviews, withdrawal or public publication.

## Transport

Use HTTPS in production. For local development use a trusted loopback origin. Send `Authorization: Bearer <personal token>` from a secret store. A connection is valid for one audience, `api` or `mcp`. Keep tokens out of URLs, prompts, skills and logs. Disable request and response body collection at proxies and in error reporting. Requests are JSON POSTs up to 96 KiB without query parameters or cookies. Responses are private and uncached.

The [operations](../../lib/vault/knowledge/agent/operations.ts) share input validation, database functions and return shapes. [Streamable HTTP](../../app/api/mcp/route.ts) at `/api/mcp` supports one finite JSON-RPC exchange per request. MCP discovery requires the connection. Batches and subscriptions are unavailable. Use the SDK's protocol negotiation and send `Accept: application/json, text/event-stream`. Tool responses contain compact JSON text. Inspect `isError` before using it.

| MCP tool              | HTTP path                           | Operation                                                                  |
| --------------------- | ----------------------------------- | -------------------------------------------------------------------------- |
| `search_vault`        | `/api/v1/vault/search`              | Search releases or discover permitted spaces and writable categories.      |
| `get_article`         | `/api/v1/vault/articles/read`       | Read the current release or its outline.                                   |
| `get_article_section` | `/api/v1/vault/articles/section`    | Read one section at an exact revision.                                     |
| `submit_article`      | `/api/v1/vault/submissions`         | Propose an article or request a permitted internal release.                |
| `submit_update`       | `/api/v1/vault/submissions/updates` | Replace a section at an exact base revision using the same release policy. |

See [finding knowledge](knowledge-spaces.md#finding-knowledge) and [submissions and retries](knowledge-inbox.md#submit). The server checks authorization on every operation. A changed membership, disabled account or revoked token takes effect without restarting a client. A release must have both grants and an explicit `internal_if_allowed` intent.

HTTP returns 400 for invalid input, 401 for a failed credential, 403 for a transport policy violation, 404 for inaccessible or missing content, 409 for conflicting revisions or retries, 429 for exhausted budgets and 503 for unavailable infrastructure. Do not retry a denied request under another identity. Refresh the authorized outline on a revision conflict. After a lost write response, retry only the same command with the same request ID.

Run `bun run db:test:knowledge` with PostgreSQL 17 tools to serve the [real handlers on loopback](../../scripts/test-database/knowledge-http.mjs) against both synthetic environments. The [private pilot](vault-agents.md) is a separate, fixed-sample service with its own tools.
