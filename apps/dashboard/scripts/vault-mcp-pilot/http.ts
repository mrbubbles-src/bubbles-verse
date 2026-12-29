import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';

import type { PilotStore } from './notes';
import {
  readInput,
  readPilotNote,
  submitInput,
  submitPilotNote,
} from './notes';

async function reply(operation: Promise<object>) {
  const result = await operation.catch(() => ({ error: 'unavailable' }));
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    isError: 'error' in result,
  };
}

function pilotTools(store: PilotStore) {
  const server = new McpServer({
    name: 'coding-vault-pilot',
    version: '0.1.0',
  });
  server.registerTool(
    'read_pilot_note',
    {
      title: 'Read a synthetic Vault note',
      description:
        'Read a released test note. Start with spaceId sandbox and noteId welcome. No access to real articles.',
      inputSchema: readInput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input) => reply(readPilotNote(store, input))
  );
  server.registerTool(
    'submit_pilot_note',
    {
      title: 'Submit a synthetic Vault note',
      description:
        'Save one fixed sample in sandbox. Use a fresh requestId per submission. Pass baseRevisionId to update. Default to review unless the user asks for internal release.',
      inputSchema: submitInput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    (input) => reply(submitPilotNote(store, input))
  );
  return server;
}

type PilotHost = {
  origin: string;
  authenticate: (request: Request) => Promise<PilotStore | null>;
};

function reject(status: number) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  if (status === 401) headers.set('WWW-Authenticate', 'Bearer');
  if (status === 405) headers.set('Allow', 'POST');
  return new Response(null, { status, headers });
}

export async function handlePilotMcp(request: Request, host: PilotHost) {
  const url = new URL(request.url);
  const suppliedHost = request.headers.get('host');
  const origin = request.headers.get('origin');
  if (
    url.origin !== host.origin ||
    (suppliedHost !== null && suppliedHost !== url.host) ||
    (origin !== null && origin !== host.origin)
  )
    return reject(403);
  if (url.pathname !== '/mcp' || url.search) return reject(404);
  if (request.method !== 'POST') return reject(405);
  try {
    const store = await host.authenticate(request);
    if (!store || !(await store.load())) return reject(401);
    const handler = createMcpHandler(() => pilotTools(store), {
      maxRequestBodySize: 16 * 1024,
      maxSubscriptions: 0,
    });
    const response = await handler.fetch(request);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch {
    return reject(503);
  }
}
