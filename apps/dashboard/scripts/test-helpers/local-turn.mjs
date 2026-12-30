import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { serve } from 'bun';

const provider = 'vault_fixture';
const server = 'coding_vault';
// A model name selects the client's Responses protocol. No model or account is used.
const model = 'gpt-5.4';

function stream(item) {
  const response = {
    id: 'resp_' + randomUUID(),
    object: 'response',
    model,
    output: [item],
    status: 'completed',
    created_at: Math.floor(Date.now() / 1000),
  };
  const partial =
    item.type === 'function_call' ? { arguments: '' } : { content: [] };
  const events = [
    {
      type: 'response.created',
      response: { ...response, status: 'in_progress', output: [] },
    },
    {
      type: 'response.output_item.added',
      output_index: 0,
      item: { ...item, ...partial, status: 'in_progress' },
    },
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response },
  ];
  const body = events
    .map(
      (event, index) =>
        'event: ' +
        event.type +
        '\ndata: ' +
        JSON.stringify({ ...event, sequence_number: index }) +
        '\n\n'
    )
    .join('');
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
    },
  });
}

/** One scripted MCP tool call followed by a final message. Only disposable fixture data may enter here. */
export function turnFixture(privateValue) {
  let active;
  let failure;
  const api = serve({
    hostname: '127.0.0.1',
    port: 0,
    development: false,
    async fetch(request) {
      if (
        request.method !== 'POST' ||
        new URL(request.url).pathname !== '/v1/responses'
      )
        return new Response(null, { status: 404 });
      try {
        assert.ok(active && active.calls < 2);
        assert.ok(!request.headers.has('authorization'));
        const body = await request.json();
        assert.ok(
          !JSON.stringify(body).includes(privateValue),
          'Private connection data reached the model input'
        );
        if (++active.calls === 2)
          return stream({
            type: 'message',
            role: 'assistant',
            id: 'msg_done',
            status: 'completed',
            content: [
              { type: 'output_text', text: 'End of fixture.', annotations: [] },
            ],
          });
        const namespace = 'mcp__' + server;
        const { tool, args } = active;
        const group = body.tools.find(
          (t) => t.type === 'namespace' && t.name === namespace
        );
        const name = group ? tool : namespace + '__' + tool;
        assert.ok(
          (group?.tools ?? body.tools).some((t) => t.name === name),
          'Missing fixture tool'
        );
        return stream({
          type: 'function_call',
          name,
          ...(group && { namespace }),
          arguments: JSON.stringify(args),
          call_id: 'call_vault',
          id: 'fc_vault',
          status: 'completed',
        });
      } catch (error) {
        failure = error;
        return new Response(null, { status: 400 });
      }
    },
  });
  const config = [
    'model_provider = "' + provider + '"',
    'model = "' + model + '"',
    'approval_policy = "on-request"',
    'approvals_reviewer = "user"',
    'sandbox_mode = "read-only"',
    '[model_providers.' + provider + ']',
    'name = "Vault Fixture"',
    'base_url = "' + api.url.origin + '/v1"',
    'wire_api = "responses"',
    'requires_openai_auth = false',
    'supports_websockets = false',
    'request_max_retries = 0',
    'stream_max_retries = 0',
  ];
  async function turn(client, rpc, cwd, { tool, args, choice, onPrompt }) {
    active = { tool, args, calls: 0 };
    const started = await rpc('thread/start', {
      cwd,
      ephemeral: true,
      sandbox: 'read-only',
      approvalPolicy: 'on-request',
      approvalsReviewer: 'user',
      model,
      modelProvider: provider,
      allowProviderModelFallback: false,
    });
    assert.equal(started.modelProvider, provider);
    const threadId = started.thread.id;
    await rpc('turn/start', {
      threadId,
      input: [
        {
          type: 'text',
          text: 'Run the synthetic Vault fixture.',
          text_elements: [],
        },
      ],
    });
    let asked = false;
    let completed;
    for (;;) {
      const message = JSON.parse(await client.line());
      if (failure) throw failure;
      const { id, method, params } = message;
      if (id != null) {
        // Never answer a request other than this exact synthetic operation.
        assert.equal(method, 'mcpServer/elicitation/request');
        assert.equal(params.threadId, threadId);
        assert.equal(params.serverName, server);
        assert.equal(params.mode, 'form');
        assert.equal(params._meta.codex_approval_kind, 'mcp_tool_call');
        assert.equal(params._meta.tool_name, tool);
        assert.deepEqual(params._meta.tool_params, args);
        assert.ok(choice && !asked);
        asked = true;
        await onPrompt();
        const result = {
          action: choice,
          content: choice === 'accept' ? {} : null,
        };
        client.send(JSON.stringify({ jsonrpc: '2.0', id, result }));
      }
      if (method === 'item/completed' && params.item.type === 'mcpToolCall') {
        assert.equal(params.threadId, threadId);
        assert.equal(params.item.server, server);
        assert.equal(params.item.tool, tool);
        assert.equal(completed, undefined);
        completed = params.item.status;
      }
      if (method === 'turn/completed' && params.threadId === threadId) {
        assert.equal(params.turn.status, 'completed');
        break;
      }
    }
    assert.equal(active.calls, 2);
    assert.equal(asked, Boolean(choice));
    assert.equal(
      completed,
      choice && choice !== 'accept' ? 'failed' : 'completed'
    );
    active = undefined;
  }
  return { config, turn, stop: () => api.stop(true) };
}
