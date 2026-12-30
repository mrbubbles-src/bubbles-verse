# Packaging a private Coding Vault plugin

Use a direct MCP configuration for an individual local client or package the same connection and [skill](../../../../.agents/skills/coding-vault/SKILL.md) together. The [builder](../../scripts/vault-plugin/archive.ts) writes a new ZIP locally. It cannot register a client, provision a server, install a plugin, authorize access or publish anything. The [fixed-sample pilot](vault-agents.md) has its own skill and incompatible tools.

## Choose a format

| Input settings                                               | Archive                                                                 | Client considerations                                                                                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [Portable](../../scripts/vault-plugin/portable.example.json) | Agent Plugins 1.0.0, one HTTPS Streamable HTTP URL and the skill        | The client must support discovery or supply its own connection settings. For a known client ID, direct MCP configuration may be simpler. |
| [OpenAI](../../scripts/vault-plugin/openai.example.json)     | Agent Plugins 1.1.0 with `extensions.com.openai.auth` on the MCP server | Requires a compatible importer and a registered OAuth client. Confirm support in the intended private workspace before linking.          |

The [OpenAI package examples](https://developers.openai.com/plugins/build/plugins#configure-mcp-authentication) show per-server extensions. The [1.0.0 MCP schema](https://agent-plugins.org/schemas/1.0.0/mcp.schema.json) rejects those fields. [1.1.0](https://agent-plugins.org/schemas/1.1.0/mcp.schema.json) allows them. Codex CLI 0.167.1 and 0.172.0-alpha.2 on Linux both recognized the portable skill and server in `plugin/read` and rejected the 1.1.0 manifest. Both formats use OAuth enforcement at the same protected resource. Server-side checks remain authoritative even if a client ignores plugin metadata.

## Build and inspect

1. Start with one example. Keep deployment-specific settings outside the repository. Use only public metadata. The resource must exactly match the Dashboard HTTPS origin plus `/api/mcp`. The example addresses are placeholders.
2. For the OpenAI variant, use the registered client ID and issuer from the [OAuth configuration](knowledge-oauth.md). Enter the issuer's authorization and token endpoints on the same origin. `tokenEndpointAuthMethod` defaults to `none` for a public client. If the registration requires credentials, configure them in the trusted client settings. Keep secrets, user and connection IDs, grants and project names out of the archive. `initialScope` defaults to `vault:read`. Select a single public or submission scope for a narrower workflow.
3. From `apps/dashboard` run `bun run vault:plugin /path/to/public-settings.json /path/to/new-vault.zip`. It refuses to overwrite an existing file. Inspect the three entries, `plugin.json`, `mcp.json` and `skills/coding-vault/SKILL.md`. Review the endpoint, scopes and current skill text before sharing. Bump the manifest version in the builder when distributing a new release.
4. Run `bun run vault:plugin:check` to let an isolated Codex client read the portable example package. It uses a temporary local marketplace with no installation or account access.
5. For a later private connection, confirm the platform's exact callback URI, supported package format and authorized client ID with the issuer. Use a disposable connection and test scope reduction, denial, write confirmation and revocation before introducing sensitive material. Verify all five tools. If importing the ZIP is unsupported, register the protected HTTPS endpoint directly where the client supports it and provision the skill separately.

## Confirm writes in Codex

OAuth consent authorizes a connection. Confirming an individual write is a separate client setting. In a clean Codex CLI 0.172.0-alpha.2 profile a scripted write reached the inbox without a tool prompt after plugin installation. When you need a prompt, set the [per-plugin policy](https://developers.openai.com/codex/config-schema.json) in the client. The following example uses the temporary test marketplace. Substitute the exact installed `plugin@marketplace` ID.

```toml
[plugins."coding-vault@vault-fixture".mcp_servers.coding_vault]
default_tools_approval_mode = "writes"
```

The policy only governs this client. Other clients can have different defaults. For mandatory review remove direct release in the Vault. Public proposals always require owner approval. For a manually configured MCP server, use the [direct server setting](knowledge-api.md#local-codex).

## Test an installed plugin locally

Run `bun run db:test:plugin` with PostgreSQL 17 tools, OpenSSL and a Codex CLI supporting local plugins and OAuth client ID metadata documents (CIMD). The [test](../../scripts/test-database/knowledge-plugin.mjs) unpacks the portable ZIP into a temporary local marketplace. It runs `codex app-server` with an empty home, file-based fixture credentials and a private test CA trusted only by the child process. The plugin supplies the server address and skill. The client sets the write confirmation policy above.

The fixture serves the actual MCP handler over loopback HTTPS. It advertises a simulated issuer that supports CIMD. Both tested CLI versions identify themselves as `https://chatgpt.com/oauth/codex/client.json`. The fixture checks that exact identifier locally. A real authorization server must independently validate client metadata and redirect URIs.

The first request discovers only `vault:read` and is declined. A separate grant allows reading and suggesting in one space. The test checks all five tools. Scripted local turns cancel one write before it reaches MCP, then confirm the same submission. The test retries it, removes the suggestion grant and verifies the change before uninstalling. The temporary profile and database are discarded. No model, account session or hosted importer is involved. See [OAuth operations](knowledge-oauth.md#operations) for the separate direct-client check.
