import { vaultDevelopment, vaultProduction } from '../editorial';
import { defineReferences } from './references';

export const knowledgeTables = {
  development: defineReferences(vaultDevelopment),
  production: defineReferences(vaultProduction),
} as const;

export type KnowledgeTables = typeof knowledgeTables.development;

// Explicit names keep both namespaces in generated migrations regardless of NODE_ENV.
export const {
  owner: vaultDevOwner,
  spaces: vaultDevSpaces,
  categories: vaultDevSpaceCategories,
  memberships: vaultDevMemberships,
  grants: vaultDevGrants,
  items: vaultDevKnowledgeItems,
  revisions: vaultDevRevisions,
  releases: vaultDevReleases,
  credentials: vaultDevCredentials,
  credentialGrants: vaultDevCredentialGrants,
  credentialEvents: vaultDevCredentialEvents,
  proposals: vaultDevProposals,
  events: vaultDevKnowledgeEvents,
  publicGrants: vaultDevPublicGrants,
  publicVersions: vaultDevPublicVersions,
  publicProposals: vaultDevPublicProposals,
  references: vaultDevReferences,
} = knowledgeTables.development;

export const {
  owner: vaultProdOwner,
  spaces: vaultProdSpaces,
  categories: vaultProdSpaceCategories,
  memberships: vaultProdMemberships,
  grants: vaultProdGrants,
  items: vaultProdKnowledgeItems,
  revisions: vaultProdRevisions,
  releases: vaultProdReleases,
  credentials: vaultProdCredentials,
  credentialGrants: vaultProdCredentialGrants,
  credentialEvents: vaultProdCredentialEvents,
  proposals: vaultProdProposals,
  events: vaultProdKnowledgeEvents,
  publicGrants: vaultProdPublicGrants,
  publicVersions: vaultProdPublicVersions,
  publicProposals: vaultProdPublicProposals,
  references: vaultProdReferences,
} = knowledgeTables.production;
