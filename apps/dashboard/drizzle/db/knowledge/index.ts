import { vaultDevelopment, vaultProduction } from '../editorial';
import { defineKnowledge } from './entries';

export const knowledgeTables = {
  development: defineKnowledge(vaultDevelopment),
  production: defineKnowledge(vaultProduction),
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
} = knowledgeTables.production;
