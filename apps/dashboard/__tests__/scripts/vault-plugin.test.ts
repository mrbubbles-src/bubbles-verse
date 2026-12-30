import { readFile } from 'node:fs/promises';

import { strFromU8, unzipSync } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pluginArchive } from '@/scripts/vault-plugin/archive';
import openai from '@/scripts/vault-plugin/openai.example.json';
import portable from '@/scripts/vault-plugin/portable.example.json';

const skillPath = 'skills/coding-vault/SKILL.md';

async function extract(settings: unknown) {
  const files = unzipSync(await pluginArchive(settings));
  expect(Object.keys(files).sort()).toEqual([
    'mcp.json',
    'plugin.json',
    skillPath,
  ]);
  const content = (path: string) => {
    const bytes = files[path];
    if (!bytes) throw new Error('Missing fixture file');
    return strFromU8(bytes);
  };
  return {
    plugin: JSON.parse(content('plugin.json')),
    mcp: JSON.parse(content('mcp.json')),
    skill: content(skillPath),
  };
}

afterEach(() => vi.unstubAllEnvs());

describe('Vault plugin archive', () => {
  it.each([portable, openai])(
    'packages the exact five-tool skill without server settings for $format',
    async (settings) => {
      vi.stubEnv('VAULT_MCP_OAUTH_BINDING_KEY', 'never-package-this');
      vi.stubEnv('CODING_VAULT_TOKEN', 'never-package-this');
      const result = await extract(settings);
      expect(result.skill).toBe(
        await readFile(
          new URL(
            '../../../../.agents/skills/coding-vault/SKILL.md',
            import.meta.url
          ),
          'utf8'
        )
      );
      expect(result.plugin.name).toBe('coding-vault');
      const schema = settings.format === 'portable' ? '1.0.0' : '1.1.0';
      const base = 'https://agent-plugins.org/schemas/' + schema + '/';
      expect(result.plugin.$schema).toBe(base + 'plugin.schema.json');
      expect(result.mcp.$schema).toBe(base + 'mcp.schema.json');
      expect(Object.keys(result.mcp.mcpServers)).toEqual(['coding_vault']);
      expect(JSON.stringify(result)).not.toContain('never-package-this');
      expect(await pluginArchive(settings)).toEqual(
        await pluginArchive(settings)
      );
    }
  );

  it('lets portable clients discover auth at the resource', async () => {
    expect((await extract(portable)).mcp.mcpServers.coding_vault).toEqual({
      type: 'streamable-http',
      url: portable.resource,
    });
  });

  it('requires explicit OAuth and starts with minimal consent on the OpenAI variant', async () => {
    expect((await extract(openai)).mcp.mcpServers.coding_vault).toEqual({
      type: 'streamable-http',
      url: openai.resource,
      extensions: {
        'com.openai': {
          auth: {
            type: 'oauth',
            authorizationServerBase: openai.issuer,
            authorizationUrl: openai.authorizationUrl,
            tokenUrl: openai.tokenUrl,
            resource: openai.resource,
            client: {
              mode: 'provided',
              clientId: openai.clientId,
              tokenEndpointAuthMethod: 'none',
            },
            defaultScopes: ['vault:read'],
          },
        },
      },
    });
  });

  it.each([
    { resource: 'http://example.test/api/mcp' },
    { resource: 'https://example.test/api/mcp?token=hidden' },
    { resource: 'https://user@example.test/api/mcp' },
    { resource: 'https://example.test/mcp' },
    { issuer: openai.issuer + '#other' },
    { tokenUrl: 'https://other.example.test/token' },
    { tokenUrl: openai.authorizationUrl },
    { authorizationUrl: 'https://auth.example.test/authorize?code=x' },
    { clientId: 'cv1.dev.mcp.placeholder' },
    { clientId: 'eyJ.fake.jwt' },
    { clientSecret: 'redacted' },
    { headers: { Authorization: 'Bearer placeholder' } },
    { initialScope: 'vault:release_internal' },
    { format: 'portable' },
    { format: 'unknown' },
  ])('rejects unsafe or ambiguous settings (case %#)', async (input) => {
    await expect(pluginArchive({ ...openai, ...input })).rejects.toThrow(
      'Invalid public plugin settings'
    );
  });
});
