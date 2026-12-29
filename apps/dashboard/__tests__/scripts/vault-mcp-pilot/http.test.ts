import { describe, expect, it, vi } from 'vitest';

import { handlePilotMcp } from '@/scripts/vault-mcp-pilot/http';
import { memoryPilot } from '@/scripts/vault-mcp-pilot/workspace';

const origin = 'https://vault.example';
const version = '2026-07-28';
const call = 'tools/call';
const read = 'read_pilot_note';
const submit = 'submit_pilot_note';
const welcome = { spaceId: 'sandbox', noteId: 'welcome' };

function request(method: string, name?: string, args?: object) {
  const headers = new Headers({
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
    'mcp-method': method,
    'mcp-protocol-version': version,
  });
  if (name) headers.set('mcp-name', name);
  return new Request(origin + '/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': version,
          'io.modelcontextprotocol/clientCapabilities': {},
          'io.modelcontextprotocol/clientInfo': {
            name: 'pilot-test',
            version: '1',
          },
        },
        name,
        arguments: args,
      },
    }),
  });
}

function client() {
  const workspace = memoryPilot();
  workspace.setMode('trial', 'review');
  const store = workspace.connect('trial');
  const authenticate = vi.fn(async () => store);
  const send = (req: Request) => handlePilotMcp(req, { origin, authenticate });
  const tool = async (name: string, args: object) => {
    const response = await send(request(call, name, args));
    expect(response.status).toBe(200);
    const { result } = await response.json();
    return { failed: result.isError, ...JSON.parse(result.content[0].text) };
  };
  return { workspace, authenticate, send, store, tool };
}

describe('isolated MCP endpoint', () => {
  it('advertises only the two synthetic operations and their effects', async () => {
    const { send } = client();
    const discovery = await send(request('server/discover'));
    expect(discovery.headers.get('cache-control')).toBe('private, no-store');
    expect((await discovery.json()).result.supportedVersions).toContain(
      version
    );
    const list = await send(request('tools/list'));
    const { result } = await list.json();
    expect(result.tools).toHaveLength(2);
    expect(result.tools).toMatchObject([
      { name: read, annotations: { readOnlyHint: true, openWorldHint: false } },
      {
        name: submit,
        annotations: {
          readOnlyHint: false,
          idempotentHint: true,
          destructiveHint: false,
        },
      },
    ]);
  });

  it('handles a stateless 2025 client without issuing a session', async () => {
    const { send } = client();
    const initialized = await send(
      new Request(origin + '/mcp', {
        method: 'POST',
        headers: {
          accept: 'application/json, text/event-stream',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-11-25',
            capabilities: {},
            clientInfo: { name: 'test', version: '1' },
          },
        }),
      })
    );
    expect(initialized.headers.has('mcp-session-id')).toBe(false);
    expect(await initialized.text()).toContain(
      '"protocolVersion":"2025-11-25"'
    );
  });

  it('honors current rights on the next tool call with no session reset', async () => {
    const { workspace, store, tool, send } = client();
    expect(await tool(read, welcome)).toMatchObject({
      failed: false,
      connectionId: 'trial',
    });
    const args = {
      spaceId: 'sandbox',
      sample: 'count',
      requestId: crypto.randomUUID(),
      intent: 'internal_if_allowed',
    };
    const proposal = await tool(submit, args);
    expect(proposal).toMatchObject({ failed: false, status: 'pending_review' });
    workspace.setMode('trial', 'release');
    expect(await tool(submit, args)).toEqual(proposal);
    const created = await tool(submit, {
      ...args,
      requestId: crypto.randomUUID(),
    });
    expect(created.status).toBe('released_internal');
    workspace.setMode('trial', 'review');
    expect(
      await tool(submit, {
        ...args,
        sample: 'paginate',
        requestId: crypto.randomUUID(),
        baseRevisionId: created.revisionId,
      })
    ).toMatchObject({ status: 'pending_review' });
    expect(
      await tool(read, { ...welcome, noteId: created.noteId })
    ).toMatchObject(created);
    expect((await store.load())?.changes).toHaveLength(3);
    workspace.setMode('trial', 'revoked');
    expect((await send(request(call, submit, args))).status).toBe(401);
    expect((await send(request(call, read, welcome))).status).toBe(401);
  });

  it('hides blocked targets and rejects attempts to pick permissions', async () => {
    const { tool, store, send } = client();
    expect(await tool(read, { ...welcome, spaceId: 'other' })).toEqual({
      failed: true,
      error: 'unavailable',
    });
    const response = await send(
      request(call, submit, {
        spaceId: 'sandbox',
        sample: 'ordering',
        requestId: crypto.randomUUID(),
        release_internal: true,
      })
    );
    const body = await response.json();
    expect(body.error ?? body.result?.isError).toBeTruthy();
    expect((await store.load())?.changes).toEqual([]);
  });

  it('rejects untrusted origins, hosts, paths and oversized bodies', async () => {
    const { send, authenticate } = client();
    for (const [header, value] of [
      ['host', 'other.example'],
      ['origin', 'null'],
      ['origin', 'https://other.example'],
    ] as const) {
      const req = request('tools/list');
      req.headers.set(header, value);
      expect((await send(req)).status).toBe(403);
    }
    expect((await send(new Request('https://other.example/mcp'))).status).toBe(
      403
    );
    expect((await send(new Request(origin + '/mcp?key=invalid'))).status).toBe(
      404
    );
    expect((await send(new Request(origin + '/mcp'))).status).toBe(405);
    expect(authenticate).not.toHaveBeenCalled();
    expect(
      (await send(request(call, read, { noteId: 'a'.repeat(16500) }))).status
    ).toBe(413);
  });

  it('fails closed without credentials or on a storage error', async () => {
    const req = request('tools/list');
    req.headers.set('cookie', 'dashboard=example');
    const denied = await handlePilotMcp(req, {
      origin,
      authenticate: async () => null,
    });
    expect(denied.status).toBe(401);
    expect(denied.headers.get('www-authenticate')).toBe('Bearer');
    const { send, store } = client();
    vi.spyOn(store, 'load').mockRejectedValue(
      new Error('sensitive storage details')
    );
    const failed = await send(request('tools/list'));
    expect(failed.status).toBe(503);
    expect(await failed.text()).toBe('');
  });
});
