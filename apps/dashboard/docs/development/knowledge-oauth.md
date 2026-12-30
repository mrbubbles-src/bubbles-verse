# Optional OAuth for Vault MCP

The Dashboard can act as an [MCP protected resource](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). Existing personal `mcp` keys continue to work. HTTP API keys, browser sessions and tokens for other resources remain separate. Only a signed-in human can manage a connection. No MCP operation publishes to the public website.

## Prerequisites

1. Complete [Vault activation](knowledge-activation.md) for a test environment, including [migration 0027](../../drizzle/0027_vault_mcp_oauth.sql). Use an isolated client registration, issuer and binding key for each environment.
2. Select a trusted authorization server supporting Authorization Code with PKCE S256, explicit consent, exact redirect checks, resource indicators, short-lived JWT access tokens and revocation. Verify how the provider maps a user to the existing, verified Dashboard identity. The current Supabase login flow alone does not provide these claims.
3. Configure the [server settings](../../lib/vault/knowledge/oauth/config.ts). The deployment must use a stable HTTPS `NEXT_PUBLIC_APP_URL` with no path. Cleartext is limited to loopback during local development. Previews and missing or invalid settings disable OAuth discovery. The application never discovers signing keys from a token.

| Server-only variable          | Required value                                                                                              |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `VAULT_MCP_OAUTH_ISSUER`      | Exact issuer identifier including its path and trailing slash if present.                                   |
| `VAULT_MCP_OAUTH_JWKS_URL`    | Absolute signing-key URL on the issuer origin, with no redirects.                                           |
| `VAULT_MCP_OAUTH_CLIENT_ID`   | One exact registered client ID, including the complete metadata URL when using CIMD.                        |
| `VAULT_MCP_OAUTH_BINDING_KEY` | Dedicated random 32-byte secret encoded as 64 lowercase hex characters. Keep it in the server secret store. |

## Issue and link a connection

Use the [credentials endpoint](knowledge-spaces.md#personal-connections) with `action: "issue"`, `audience: "mcp_oauth"` and minimal assignments. It returns a connection ID and expiry. The ID is a reference. It grants no access by itself.

Have the issuer bind the selected connection to the verified user and client during consent. The issuer must use authoritative account data and server-side consent state. Never copy a subject or connection ID from arbitrary user metadata, query parameters, tool inputs or model instructions. Preserve the binding when refreshing a token. The issuer and its consent UI are separate operator decisions.

The Dashboard validates the [RFC 9068](https://www.rfc-editor.org/rfc/rfc9068) access token with [JOSE](../../lib/vault/knowledge/oauth/token.ts). Use RS256, `typ: at+jwt`, a signing `kid`, exact `iss` and `client_id`, a unique `jti`, `iat` and `exp` at most ten minutes apart. Use one string `aud` equal to the canonical resource URL including `/api/mcp`. The signed `sub` is the corresponding Auth user UUID. The signed `vault_connection_id` is the issued connection UUID. The only transport is the Authorization bearer header. Opaque, ID and sender-constrained tokens need a different integration.

## Discovery and consent

A 401 challenge points to `/.well-known/oauth-protected-resource/api/mcp` on the configured Dashboard origin. The [resource document](../../lib/vault/knowledge/oauth/resource.ts) advertises basic internal read access. Configure a different scope explicitly for a public-only or submission-only connection. The issuer advertises its supported scopes and handles consent. Return a space-delimited `scope` string.

| Scope                    | Maximum effect                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `vault:read`             | Discover authorized internal spaces and read their released content.                                      |
| `vault:suggest`          | Discover writable targets and submit internal drafts.                                                     |
| `vault:release_internal` | With `vault:suggest`, both live release grants and explicit intent, release an internal creation or edit. |
| `vault:public:read`      | Read published articles through MCP. Anonymous website access is unchanged.                               |
| `vault:public:suggest`   | Submit a separate public proposal for personal review when the owner has delegated this right.            |

Updates need both read and suggest for the selected target. Missing consent yields a 403 challenge with the minimum required scopes and a tool error with `_meta["mcp/www_authenticate"]`. Missing direct release consent leaves a valid suggestion in review. Missing Vault grants never trigger a request for expanded consent. PostgreSQL rechecks the credential, identity, expiry and live grants for every operation. It receives a server-generated binding proof, scopes and expiry. No raw bearer, signing key or binding key goes to the database.

## Operations

- For an existing connection, use `set_release` to return internal writes to review, `restrict` to drop individual permissions or `revoke` to block the connection, including newly refreshed tokens. Revoke the grant at the issuer too. A self-contained token may otherwise remain valid until expiry after issuer-side cancellation alone.
- Publish replacement signing keys in advance. The key cache lasts up to five minutes with a 30-second cooldown on unknown key IDs. If a signing key is compromised, stop OAuth traffic and revoke affected connections immediately. Changing the binding secret, client, issuer or resource requires new bindings. Explicitly revoke obsolete connections before restoring an earlier configuration.
- Run `bun run db:test:codex` with a recent Codex CLI supporting `mcp login --no-browser` and `app-server`. The [isolated client](../../scripts/test-database/knowledge-codex-oauth.mjs) receives simulated denial and consent, exchanges a code with PKCE and starts after the first token expires. The [loopback issuer](../../scripts/test-database/knowledge-pkce.mjs) checks the resource, client and scope on refresh. Even when the owner has since enabled direct release, the original read and suggest consent keeps the submission in review. No model turn, account or browser is needed.
- The [compiled application test](knowledge-activation.md#local-publication-test) uses a temporary HTTPS key service. Before real use verify the selected issuer, refresh, authorization cancellation, revocation, actual [plugin linking](https://developers.openai.com/plugins/build/auth) and client confirmation of writes with synthetic content. The local tests cover neither a hosted provider nor a user's interactive choices.
