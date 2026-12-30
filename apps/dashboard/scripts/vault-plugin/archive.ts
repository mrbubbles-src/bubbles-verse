import { readFile } from 'node:fs/promises';

import { strToU8, zipSync } from 'fflate';
import { z } from 'zod';

const https = z
  .string()
  .max(1024)
  .refine((value) => {
    const url = URL.parse(value);
    return (
      url?.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !value.includes('?') &&
      !value.includes('#') &&
      (value === url.href || value === url.origin)
    );
  });

const resource = https.refine(
  (value) => URL.parse(value)?.pathname === '/api/mcp'
);
const openai = z
  .strictObject({
    format: z.literal('openai'),
    resource,
    issuer: https,
    authorizationUrl: https,
    tokenUrl: https,
    clientId: z
      .string()
      .regex(/^[A-Za-z0-9._~-]{1,256}$/)
      .refine((value) => !value.startsWith('cv1.') && !value.startsWith('eyJ')),
    tokenEndpointAuthMethod: z
      .enum([
        'none',
        'client_secret_basic',
        'client_secret_post',
        'private_key_jwt',
      ])
      .default('none'),
    initialScope: z
      .enum([
        'vault:read',
        'vault:suggest',
        'vault:public:read',
        'vault:public:suggest',
      ])
      .default('vault:read'),
  })
  .refine((value) => {
    const issuer = URL.parse(value.issuer);
    return (
      issuer &&
      value.authorizationUrl !== value.tokenUrl &&
      [value.authorizationUrl, value.tokenUrl].every(
        (endpoint) => URL.parse(endpoint)?.origin === issuer.origin
      )
    );
  });

const settings = z.discriminatedUnion('format', [
  z.strictObject({ format: z.literal('portable'), resource }),
  openai,
]);

const encode = (data: unknown) => strToU8(JSON.stringify(data, null, 2) + '\n');
const manifest = (schema: string) =>
  encode({
    $schema: schema + 'plugin.schema.json',
    name: 'coding-vault',
    version: '0.1.0',
    description:
      'Search released engineering knowledge and submit a finding or focused correction with permission.',
    extensions: {
      'com.openai': {
        interface: {
          displayName: 'Coding Vault',
          shortDescription:
            'Find engineering decisions and submit findings for review.',
          capabilities: ['Read', 'Write'],
          defaultPrompt: [
            'Search the Coding Vault for prior decisions about this issue.',
          ],
        },
      },
    },
  });

function extension({
  resource,
  issuer,
  authorizationUrl,
  tokenUrl,
  clientId,
  tokenEndpointAuthMethod,
  initialScope,
}: z.infer<typeof openai>) {
  const auth = {
    type: 'oauth',
    resource,
    authorizationServerBase: issuer,
    authorizationUrl,
    tokenUrl,
    client: { mode: 'provided', clientId, tokenEndpointAuthMethod },
    defaultScopes: [initialScope],
  };
  return { extensions: { 'com.openai': { auth } } };
}

/** Build a portable plugin offline. Never copy a directory, environment file or local client configuration. */
export async function pluginArchive(input: unknown) {
  const validated = settings.safeParse(input);
  if (!validated.success) throw new Error('Invalid public plugin settings');
  const data = validated.data;
  const schema =
    'https://agent-plugins.org/schemas/' +
    (data.format === 'portable' ? '1.0.0/' : '1.1.0/');
  const mcp = encode({
    $schema: schema + 'mcp.schema.json',
    mcpServers: {
      coding_vault: {
        type: 'streamable-http',
        url: data.resource,
        ...(data.format === 'openai' && extension(data)),
      },
    },
  });
  const skill = await readFile(
    new URL('../../../../.agents/skills/coding-vault/SKILL.md', import.meta.url)
  );
  return zipSync(
    {
      'plugin.json': manifest(schema),
      'mcp.json': mcp,
      'skills/coding-vault/SKILL.md': new Uint8Array(skill),
    },
    { mtime: new Date(2000, 0, 1) }
  );
}
