# Synthetic Vault MCP pilot

This pilot uses fixed sample notes and a [standalone policy](../../lib/vault/agent-access.ts) to test one authenticated connection and explicit target at a time. For database-backed calls see the [Vault API and MCP](knowledge-api.md) and [activation guide](knowledge-activation.md). Those calls check live memberships and token grants in PostgreSQL.

Resolve the current membership and connection grant on the server for the same identity, membership ID and target. Include account, credential, consent and target validity in this lookup. A missing grant denies access. Fetch fresh grants before returning a replay and within the transaction that commits a change. A new membership must have a new ID.

| Operation                                  | Required on both grants                                           | Effect                                                |
| ------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------- |
| Read                                       | `read`                                                            | Read a released revision.                             |
| Create                                     | `suggest`                                                         | Submit a proposal.                                    |
| Update                                     | `suggest` and `read`                                              | Propose a change to the current released revision.    |
| Release an internal submission immediately | The corresponding create or update rights plus `release_internal` | Only for `internal_if_allowed` in the selected space. |

Omitting the intent selects `review_only`. Removing either release grant leaves the other permissions intact. Public submissions always require review. The agent has no operation to approve, delete, publish publicly or change permissions. Anonymous reading of published articles remains separate.

Run `bun run test:run __tests__/lib/vault/agent-access.test.ts` from the Dashboard directory to check the matrix.

## Synthetic pilot

The [pilot](../../scripts/vault-mcp-pilot/notes.ts) only accepts three fixed example texts in a synthetic space. Its store belongs to one test account. The in-memory implementation discards changes on exit. Each workspace holds at most 100 submissions. The welcome note is read-only.

The store must advance its version for every permission change and submission. A conditional append that loses a race causes a fresh check of the permissions, retry key and released revision. Replaying a request on the same connection returns the original receipt. Changing the submission requires a new request ID. Proposed revisions stay out of reads.

Run `bun run test:run __tests__/scripts/vault-mcp-pilot` for the pilot checks.

Use the [pilot skill](../../scripts/vault-mcp-pilot/skills/coding-vault/SKILL.md) with the matching test connection. Package it as `skills/coding-vault/SKILL.md`. It accepts synthetic test requests only. Keep credentials and site-specific identifiers out of the skill.

The [HTTP handler](../../scripts/vault-mcp-pilot/http.ts) serves only `POST /mcp` in the test host. It checks the configured origin, Host and any browser Origin before invoking the host's authentication adapter. Bind the store to the verified caller. Keep the adapter specific to that host. Never accept a Dashboard cookie as an MCP credential. The pilot has no Next.js route, production environment variables or database connection.

1. Discover the tools and read `welcome` in `sandbox` using `read_pilot_note`. Verify the synthetic connection ID.
2. Cancel a write in the client. Verify no submission was saved. Then allow `submit_pilot_note` with a new UUID in `requestId` and one of `paginate`, `ordering` or `count` in `sample`. Repeat the exact request. Both receipts must match.
3. Enable internal release on the test connection. Send a new sample with `intent: "internal_if_allowed"`. Use its returned `revisionId` as `baseRevisionId` for an update. Read the updated text with its stable `noteId`.
4. Return the connection to review. Try another new note and another update with fresh request IDs. Both should report `pending_review`. The last released version must remain readable and unchanged.
5. Revoke the connection and repeat a call. Verify denial and check a second connection independently. Client confirmations and server release permissions are separate checks.

### Local Codex client

Run `bun run vault:pilot:check` from `apps/dashboard` with Node, Bun and the Codex CLI installed on Linux or macOS. This starts an isolated server, checks the skill and both tools through the experimental Codex app-server API, and tests retries, read-only access and release revocation. It uses a temporary Codex home and no model turn. The test stops both processes and removes its files. It does not cover Cloud identity or interactive confirmations.

### Interactive confirmation test

Use a fresh terminal for the client. Generate a temporary token. Only the SHA-256 digest should appear on screen.

```sh
export VAULT_PILOT_TOKEN="$(openssl rand -hex 32)"
printf %s "$VAULT_PILOT_TOKEN" | openssl dgst -sha256
```

In a second terminal without the token, change to `apps/dashboard` and run `bun run vault:pilot <digest>`. Replace the placeholder with just the 64 lowercase hex characters from the digest. The server binds to `127.0.0.1:39891`. It starts in `review`. Enter `read`, `review` or `release` to change rights, `status` to count submissions and `revoke` to stop. Closing the terminal or reaching 30 minutes also ends the test.

In the client terminal, check `codex mcp list` for name conflicts. For a new test name, register the local server and start Codex from the same shell.

```sh
codex mcp add coding_vault_pilot --url http://127.0.0.1:39891/mcp --bearer-token-env-var VAULT_PILOT_TOKEN
codex
```

Once finished, stop the test server, remove only the entry created for this test with `codex mcp remove coding_vault_pilot` and run `unset VAULT_PILOT_TOKEN`. Never reuse this token in a project or another client. Site-hosted plugins use their own connection.
