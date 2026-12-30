import 'server-only';

import type { operations } from '../agent/operations';
import type { VaultScope } from './config';
import type { Consent } from './resource';

type Name = keyof typeof operations;
const read: VaultScope[] = ['vault:read'];
const suggest: VaultScope[] = ['vault:suggest'];
const publicRead: VaultScope[] = ['vault:public:read'];
const publicSuggest: VaultScope[] = ['vault:public:suggest'];

// Each alternative is one complete minimum for the chosen target and operation.
const alternatives: Record<Name, VaultScope[][]> = {
  search_vault: [read, publicRead, suggest, publicSuggest],
  get_article: [read, publicRead],
  get_article_section: [read, publicRead],
  submit_article: [suggest, publicSuggest],
  submit_update: [
    [...read, ...suggest],
    [...publicRead, ...publicSuggest],
  ],
};

export function securitySchemes(name: Name) {
  return alternatives[name].map((scopes) => ({ type: 'oauth2', scopes }));
}

/** Only challenge for missing consent. A denied Vault grant never prompts for broader access. */
export function scopeChallenge(name: Name, input: unknown, consent: Consent) {
  if (!input || typeof input !== 'object') return;
  const target = 'target' in input ? input.target : null;
  const isPublic =
    target &&
    typeof target === 'object' &&
    'kind' in target &&
    target.kind === 'public';
  const mode = name === 'search_vault' && 'mode' in input ? input.mode : null;
  if (mode === 'spaces' && consent.scopes.includes('vault:suggest')) return;
  const [internal, external] =
    mode === 'targets' ? [suggest, publicSuggest] : alternatives[name];
  const required = isPublic ? external : internal;
  if (!required || required.every((scope) => consent.scopes.includes(scope)))
    return;
  return [
    'Bearer resource_metadata="' + consent.metadataUrl + '"',
    'error="insufficient_scope"',
    'error_description="Additional consent is required for this operation."',
    'scope="' + required.join(' ') + '"',
  ].join(', ');
}
