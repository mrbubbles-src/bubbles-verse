# Vault agent access

The [agent policy](../../lib/vault/agent-access.ts) evaluates an authenticated connection for one explicit target. It is isolated from the existing Dashboard editor and public reader.

Resolve the current membership and connection grant on the server for the same identity, membership ID and target. Include account, credential, consent and target validity in this lookup. A missing grant denies access. Fetch fresh grants before returning a replay and within the transaction that commits a change. A new membership must have a new ID.

| Operation                                  | Required on both grants                                           | Effect                                                |
| ------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------- |
| Read                                       | `read`                                                            | Read a released revision.                             |
| Create                                     | `suggest`                                                         | Submit a proposal.                                    |
| Update                                     | `suggest` and `read`                                              | Propose a change to the current released revision.    |
| Release an internal submission immediately | The corresponding create or update rights plus `release_internal` | Only for `internal_if_allowed` in the selected space. |

Omitting the intent selects `review_only`. Removing either release grant leaves the other permissions intact. Public submissions always require review. The agent has no operation to approve, delete, publish publicly or change permissions. Anonymous reading of published articles remains separate.

Run `bun run test:run __tests__/lib/vault/agent-access.test.ts` from the Dashboard directory to check the matrix.
