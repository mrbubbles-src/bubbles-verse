import 'server-only';

import { applicationStage } from '@bubbles/database-access/environment';

import type { OAuthConfig, VaultScope } from './config';
import { trustedOrigin } from '../origin';
import { knowledgeReply } from '../responses';
import { oauthConfig } from './config';

const initial: VaultScope = 'vault:read';

export function protectedResource(request: Request) {
  // Read the URL before possible early returns. Cache Components would
  // otherwise prerender a permanent 404 when the build has no runtime secrets.
  const query = new URL(request.url).search;
  const stage = applicationStage(process.env);
  const config = stage && oauthConfig(stage);
  if (
    !stage ||
    !config ||
    query ||
    !trustedOrigin(request.headers, stage, 'agent')
  )
    return knowledgeReply({ error: 'not_found' }, 404);
  // Start with read-only consent. The client can request specific additional
  // scopes for a tool, but should never implicitly request direct release.
  return knowledgeReply({
    resource: config.resource,
    authorization_servers: [config.issuer],
    bearer_methods_supported: ['header'],
    scopes_supported: [initial],
  });
}

export function authenticationChallenge(config: OAuthConfig, invalid: boolean) {
  return [
    'Bearer resource_metadata="' + config.metadataUrl + '"',
    'scope="' + initial + '"',
    ...(invalid
      ? [
          'error="invalid_token"',
          'error_description="A valid MCP access token is required."',
        ]
      : []),
  ].join(', ');
}

export type Consent = {
  metadataUrl: string;
  scopes: readonly VaultScope[];
};
