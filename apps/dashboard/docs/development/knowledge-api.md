# Vault API and MCP

These optional endpoints run inside the Dashboard. They require the [separate agent login](knowledge-spaces.md#personal-connections), the configured Dashboard origin and an individual bearer credential from this environment. No existing app key, Supabase cookie or anonymous website session grants access. Previews and missing agent database configuration have no active endpoint. No tool manages membership, credentials, reviews, withdrawal or public publication.

## Transport

Use HTTPS in production. For local development use a trusted loopback origin. Send `Authorization: Bearer <personal token>` from a secret store. A personal key is valid for one audience, `api` or `mcp`. MCP also supports [dedicated OAuth connections](knowledge-oauth.md) when configured. Keep tokens out of URLs, prompts, skills and logs. Disable request and response body collection at proxies and in error reporting. Requests are JSON POSTs up to 96 KiB without query parameters or cookies. Responses are private and uncached.

The [operations](../../lib/vault/knowledge/agent/operations.ts) share input validation, database functions and return shapes. [Streamable HTTP](../../app/api/mcp/route.ts) at `/api/mcp` supports one finite JSON-RPC exchange per request. MCP discovery requires the connection. Batches and subscriptions are unavailable. Use the SDK's protocol negotiation and send `Accept: application/json, text/event-stream`. Tool responses contain compact JSON text. Inspect `isError` before using it.

| MCP tool              | HTTP path                           | Operation                                                                    |
| --------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| `search_vault`        | `/api/v1/vault/search`              | Search releases, discover spaces or browse readable and writable categories. |
| `get_article`         | `/api/v1/vault/articles/read`       | Read the current release or its outline.                                     |
| `get_article_section` | `/api/v1/vault/articles/section`    | Read one section at an exact revision.                                       |
| `submit_article`      | `/api/v1/vault/submissions`         | Propose an article or request a permitted internal release.                  |
| `submit_update`       | `/api/v1/vault/submissions/updates` | Replace a section at an exact base revision using the same release policy.   |

See [finding knowledge](knowledge-spaces.md#finding-knowledge) and [submissions and retries](knowledge-inbox.md#submit). The server checks authorization on every operation. A changed membership, disabled account or revoked token takes effect without restarting a client. A release must have both grants and an explicit `internal_if_allowed` intent.

The [search result contract](../../lib/vault/knowledge/search-results.ts) checks the selected audience, permitted fields and page size after the database applies access controls. Every row must match, including the extra row used to detect another page. An unexpected column or target fails the whole response without exposing the row or a validation trace.

HTTP returns 400 for invalid input, 401 for a failed credential, 403 for a transport policy violation, 404 for inaccessible or missing content, 409 for conflicting revisions or retries, 429 for exhausted budgets and 503 for unavailable infrastructure or an unexpected result shape. Do not retry a denied request under another identity. Refresh the authorized outline on a revision conflict. After a lost write response, retry only the same command with the same request ID.

Run `bun run db:test:knowledge` with PostgreSQL 17 tools to serve the [real handlers on loopback](../../scripts/test-database/knowledge-http.mjs) against both synthetic environments. The [private pilot](vault-agents.md) is a separate, fixed-sample service with its own tools.

## Local Codex

The [portable skill](../../../../.agents/skills/coding-vault/SKILL.md) contains workflow instructions only. Keep the token in the client's environment. In a separate Codex configuration for a permitted environment, register the endpoint with a scoped MCP credential. The example uses a local Dashboard running on its normal port.

```toml
[mcp_servers.coding_vault]
url = "http://dashboard.mrbubbles.test:3004/api/mcp"
bearer_token_env_var = "CODING_VAULT_TOKEN"
default_tools_approval_mode = "writes"
```

The [Codex configuration](https://developers.openai.com/codex/config-schema.json) above requests a prompt for write tools. A client confirmation permits one tool invocation. The Vault checks effective access when the request arrives. The separate public approval still requires an owner session.

For a separate [OAuth connection](knowledge-oauth.md), the following example uses a registered public client. Set the exact resource and client ID for that environment. Start with only the required scopes. Leave `bearer_token_env_var` out of this configuration.

```toml
[mcp_servers.coding_vault]
url = "https://dashboard.example.test/api/mcp"
oauth_resource = "https://dashboard.example.test/api/mcp"
oauth.client_id = "vault-public-client"
scopes = ["vault:read", "vault:suggest"]
default_tools_approval_mode = "writes"
```

After the issuer and Vault connection are ready, run `codex mcp login coding_vault` in the intended profile. Complete consent in that client. Keep callback URLs and credentials private. These scopes allow reading and submitting internal proposals. Enabling direct release also requires consent for `vault:release_internal`.

### Isolated client checks

- Run `bun run db:test:codex` with PostgreSQL 17 tools and a Codex CLI supporting `app-server` and `mcp login --no-browser`. The [client scenario](../../scripts/test-database/knowledge-codex.mjs) creates an isolated home, copies the skill, and starts an ephemeral client with a temporary MCP connection. It checks discovery and invokes all five tools directly. It verifies retries, direct release, section changes and a live downgrade on the same connection. The [OAuth scenario](knowledge-oauth.md#operations) tests consent and refresh separately.
- Run `bun run db:test:approvals` for the [confirmation scenario](../../scripts/test-database/knowledge-approval.mjs). A [loopback stub](../../scripts/test-helpers/local-turn.mjs) supplies scripted Responses events. The test only answers requests for the exact synthetic tool and arguments under a disposable profile. It verifies that a read proceeds, declined or cancelled writes send no MCP tool call, and a confirmed change goes to review if direct release is removed while the prompt is open. No account or model is used. Check the actual dialogs separately in each intended client.
- With OpenSSL available, `bun run db:test:knowledge --codex --plugin --approvals` runs the above checks and the installed plugin scenario together. The combined run passed with Codex CLI 0.167.1 and 0.172.0-alpha.2 on Linux.

A [private plugin](knowledge-plugin.md) can package the skill and transport metadata. The connection must still map to an independently authorized identity and a limited server-side grant. The Dashboard verifies access tokens from a separately configured authorization server. Do not copy personal bearer values into plugin manifests or assume the synthetic hosted pilot can access this service.

## Private references

On an internal `get_article` or `articles/read`, pass `includeReferences: true` to receive a compact `references` array. It also works with `outlineOnly`. An agent needs read access to both the space and the public catalog, including any required OAuth consent. An inaccessible or changed reference disappears without a placeholder or count. The server checks both releases in the same statement. To read a linked article, use its exact public `itemId` and `revisionId` with the public target.

The [owner's reference commands](knowledge-inbox.md#optional-private-references) are session-only. Searches, individual sections, public articles and default responses have no reference field.

## Public reads

Use `{ "kind": "public" }` as the entire target with an explicit `publicActions` read grant. The public website remains available without credentials. The [public search projection](../../drizzle/0023_vault_knowledge_public_read.sql) selects published Vault entries before ranking. A public agent may filter by `articleType` of `knowledge_article` or `development_insight`. Existing posts default to `knowledge_article`.

Use `mode: "categories"` with `read` on the selected target to browse categories with current articles and their parents. Pass `categoryId` for a parent's immediate children or `query` to filter by category name. Use `mode: "targets"` with `suggest` for submission destinations. Public destinations are limited to child categories with a live entry. An internal writer can also discover empty categories in the chosen space.

Public item IDs are existing text identifiers. Pass the returned opaque `revisionId` unchanged. [The read adapter](../../lib/vault/knowledge/publications/reader.ts) returns approved Markdown or extracts text from the existing serializer's public representation without evaluating MDX. For unsupported rich content it returns a read-only excerpt and the article slug. Editor state, review records, identity fields and internal targets stay off this interface.

## Public proposals

Use a separate `requestId` and `target` of `{ "kind": "public" }`. For a new proposal supply `articleType`, `title` (up to 160 characters), `description` (up to 240), `markdown`, optional `tags`, a `reason` and `categoryId`. A null category leaves placement to the owner. An explicit category must already be public. Omit `sources`, `slug`, private IDs and internal links. Write a new generalized example. No field automatically links a proposal to an internal document.

Updates require an exact public `itemId`, `baseRevisionId`, `sectionId`, replacement `markdown` and `reason`. The [server patcher](../../lib/vault/knowledge/publications/submissions.ts) checks that the current serialized edition matches its editor blocks. Unsupported or divergent material needs human editing. [Migration 0024](../../drizzle/0024_vault_knowledge_public_inbox.sql) stores the proposal separately. The response contains only `proposalId`, `revisionId` and `pending_review`, even when internal direct release is enabled. No public page changes on submission.
