# Vault and Blog data ownership

Use [app-specific schemas](../../../../docs/contracts/application-data.md) in the shared Supabase project. Vault entries include the main text, publication state and author reference from `content_items`, their tags, the category and the vault-specific settings. A separate category table alone does not isolate a test edit.

Read the current app module and content type before a migration. The existing editor identifies Vault content by `vault` and `vault_entry`. A future Blog uses its own pair. Keep user accounts, author identities, the Dashboard access policy and unrelated Bubblophy tables independent.

For cutover, inventory the active readers, check unresolved references, exercise both rollback and migration with test records, and verify both directions of the permission boundary. Compare item, tag, category and publication counts before switching the writers. Review uploaded assets separately. Do not copy production drafts into development without an explicit decision.
