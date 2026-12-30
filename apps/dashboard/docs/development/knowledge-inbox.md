# Internal submissions and review

The [submission service](../../lib/vault/knowledge/submissions.ts) accepts one command at a time through [`POST /api/vault/knowledge/submissions`](../../app/api/vault/knowledge/submissions/route.ts). Use the same verified browser session as for [space commands](knowledge-spaces.md). JSON bodies are limited to 64 KiB.

## Submit

Use a fresh UUID for `requestId` per logical operation. Retry with exactly the same fields. The target is always explicit. Here is a new article in a space without a category.

```json
{
  "target": {
    "kind": "internal",
    "spaceId": "476a9d77-2b44-40ed-bdfe-eb4735c090f8"
  },
  "requestId": "c4228766-6b85-46db-af55-d60aeb92a5c1",
  "reason": "Verified a bounded query in a test fixture.",
  "title": "Paging a list",
  "description": "Use a bounded query and stable ordering.",
  "categoryId": null,
  "markdown": "## Change\n\nLimit the number of rows before sending the response.",
  "tags": ["pagination"],
  "sources": ["Synthetic fixture"],
  "intent": "review_only"
}
```

An update takes the same `target`, `requestId`, `reason` and `intent` plus `itemId`, `baseRevisionId`, `sectionId` and replacement `markdown` including the section heading. The server preserves metadata and all other blocks. Read the current release again after a conflict.

Both operations require `suggest`. Updates also require `read`. With `internal_if_allowed` the caller can request a direct release. The service defaults to `review_only`. [Migration 0019](../../drizzle/0019_vault_knowledge_submissions.sql) checks the active membership and, for an agent, its current connection grants. The database locks the space and checks authorization again before processing a retry or writing the candidate.

The receipt contains `proposalId`, `itemId`, `revisionId` and either `released_internal` or `pending_review`. It describes the original operation. A later review does not change this receipt. Reusing an ID with different content in the same membership and connection returns 409. A new connection or membership has its own retry namespace. Requests without access return 404, including retries. No internal submission creates a public draft.

## Review and recovery

[`POST /api/vault/knowledge/inbox`](../../app/api/vault/knowledge/inbox/route.ts) uses the [strict session command schema](../../lib/vault/knowledge/inbox.ts). Supply `spaceId` and `action`. Each list supports `offset` and `limit` (default 20, maximum 50). Every command requires current read access. Agent connections have no execute grants on these [review functions](../../drizzle/0020_vault_knowledge_review.sql).

- Use `mine` with `suggest` to see your submissions, including submissions from your agents. Use `inbox` with `review` to see the space queue. Pass `status` to filter. The queue defaults to `pending_review`.
- `proposal` with `proposalId` returns the original, current candidate, feedback and current release ID to the contributor or reviewer. Reviewers can also inspect the base and originating connection.
- `request_changes`, `reject`, `revise` and `accept` require the exact `proposalId` and `candidateRevisionId`. Include a `note` except on acceptance, where it is optional. Only a reviewer can decide. Acceptance also requires `release_internal`. Candidates awaiting changes cannot be accepted.
- `revise` takes the full draft fields including `categoryId` and `markdown`. A reviewer with `edit` may revise. A contributor with `suggest` can respond to requested changes on their own submission. Every revision resets the candidate to `pending_review`. No change updates the visible edition until acceptance. Stale candidates or outdated bases cause 409. A reviewer can still reject an outdated proposal.
- `history` takes optional `itemId`, `credentialId`, `directOnly`, `since` (inclusive) and `until` (exclusive) UTC filters. `compare` takes an `eventId` to retrieve the base and event revision. These operations require `review`.
- `withdraw` takes `itemId`, `currentRevisionId` and `reason`. `restore` adds `restoreRevisionId` and accepts a null current ID after withdrawal. Both require `review` and `release_internal`. Restoring a previously released version creates a fresh revision. Pending and rejected versions are ineligible.

Run `bun run db:test:knowledge` to exercise these workflows with separate accounts and real concurrent PostgreSQL clients. [Lock tests](../../scripts/test-database/knowledge-locks.mjs) wait for a blocked writer before committing a rights change. [Review tests](../../scripts/test-database/knowledge-review.mjs) race two decisions on the same base.

## Optional private references

A published explanation may inform several private reports. [Migration 0028](../../drizzle/0028_vault_private_references.sql) stores each reference only in its original space. It binds the two exact editions after release. No public page, public query, submission or approval gains a reverse pointer. Deleting a public article never depends on a private record.

The following inbox commands require the pinned owner's browser session with `read` and `edit` in the space. Include the internal `spaceId` and `itemId` with each command.

1. Use `preview_reference` with the public `slug`, for example `backend/performance/paging`. Verify the article and the internal release before confirming.
2. Use `link_public` with the returned `currentRevisionId`, `publicItemId` and `publicRevisionId`. A stale selection conflicts. Repeating the same active pair returns its existing `referenceId`. Up to eight references can be attached per internal article.
3. Use `list_references` to inspect existing associations. If an edition changed or became inaccessible, ordinary readers see no reference. The owner's list retains the removable reference ID and time with a null article.
4. Use `unlink_public` with `referenceId` to remove the association and retain the actor and time for audit. To replace a stale pairing, unlink it and confirm a new preview. Neither operation edits either article.

## Public proposal review

Use the [public proposal endpoint](../../app/api/vault/knowledge/publications/route.ts) at `POST /api/vault/knowledge/publications` with the verified owner's Dashboard session. [The command contract](../../lib/vault/knowledge/publications/review.ts) rejects unknown fields. Only the pinned Vault owner with active Dashboard ownership can handle public agent proposals. Existing human editor permissions stay unchanged. No agent or website reader can open the queue.

1. `list` shows `pending_review` by default. Filter by `status` or page with `limit` and `offset`. Open a `preview` with `proposalId` to inspect the original, candidate, prior edition, category, author and source connection. Keep previews in the protected session. No public preview URL is generated.
2. Check the entire candidate for project-specific details, including the title, summary, tags, examples and links. Review is a human confidentiality decision. No automatic redaction is assumed.
3. For a new post use `revise` with `proposalId`, `candidateRevisionId`, `articleType`, `title`, `description`, `tags`, `markdown`, `categoryId` and the complete `slug`. Choose a child category and a leaf under its current path. A revision always requires another preview. For an update, the existing attribution and path are preserved unless the path is explicitly revised.
4. Either `reject` the exact candidate with a `note` or request `publish` with `proposalId`, `candidateRevisionId`, the fresh `reviewTag` and `confirmPublication: true`. The publish command accepts no content fields. A null tag means the proposal is incomplete or its public base is stale. Review the current edition and reject stale suggestions before resubmitting.
5. [Migration 0025](../../drizzle/0025_vault_knowledge_public_review.sql) rechecks the owner and reviewed context under lock, applies the approved version and records the decision in one transaction. New posts use the owner's existing public author profile. Updates keep the existing author. After publication the regular editor handles human edits and withdrawal. Changing a public category or author profile later can still affect multiple articles under the existing editorial permissions.

### Inspect an earlier version

The same session endpoint offers a private [revision history](../../drizzle/0031_vault_public_proposal_history.sql) for a public proposal. It covers the initial agent submission, owner revisions and the decision. Subsequent edits made in the ordinary public editor are outside this history. A recorded actor or credential does not change the public byline.

- Use `history` with `proposalId` to read up to `limit` versions, newest first (default 20, maximum 50). Only the original submission has a `credentialId`. Pass `nextRevisionId` as `revisionId` to continue along the same chain even if another edit arrives. A null value ends the list.
- Use `compare` with `proposalId` and `revisionId` to read `selected` and its immediate `previous` version. The original has a null predecessor. This comparison excludes raw editor state and approval tokens. To publish, return to `preview` and check the current candidate.
