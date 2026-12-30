import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { dirname } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';

export const executable = (name) =>
  execFileSync('which', [name], { encoding: 'utf8' }).trim();

export function start(command, args, cwd, extra = {}) {
  const child = spawn(command, args, {
    cwd,
    env: {
      HOME: cwd,
      CODEX_HOME: cwd,
      PATH: dirname(process.execPath) + ':/usr/bin:/bin',
      ...extra,
    },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const stop = () => child.kill('SIGKILL');
  const timer = setTimeout(stop, 45_000);
  child.once('close', () => clearTimeout(timer));
  const output = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  const exit = once(child, 'close');
  const line = async () => {
    const next = await output.next();
    assert(
      !next.done,
      command + ' stopped unexpectedly. Check the version and port.'
    );
    return next.value;
  };
  const send = (input) => child.stdin.write(input + '\n');
  return { send, line, exit, stop };
}

// Sequential calls only. The client never receives a model turn or user credentials.
export async function appServer(client) {
  let id = 0;
  const send = (message) =>
    client.send(JSON.stringify({ jsonrpc: '2.0', ...message }));
  async function rpc(method, params) {
    send({ id: ++id, method, params });
    for (;;) {
      const message = JSON.parse(await client.line());
      assert(
        !(message.method && message.id != null),
        'Unexpected client request'
      );
      if (message.id !== id) continue;
      assert(!message.error, 'Codex app-server failed at ' + method);
      return message.result;
    }
  }
  await rpc('initialize', {
    clientInfo: { name: 'vault_check', version: '0.1.0' },
    capabilities: { experimentalApi: true },
  });
  send({ method: 'initialized' });
  return rpc;
}

export async function connect(
  client,
  cwd,
  server,
  tools,
  authStatus = 'bearerToken'
) {
  const rpc = await appServer(client);
  return toolCalls(rpc, cwd, server, tools, authStatus, 'coding-vault');
}

export async function toolCalls(
  rpc,
  cwd,
  server,
  tools,
  authStatus,
  skillName
) {
  const inventory = await rpc('mcpServerStatus/list', {
    detail: 'toolsAndAuthOnly',
  });
  const link = inventory.data.find((item) => item.name === server);
  assert.equal(link?.authStatus, authStatus);
  assert.deepEqual(Object.keys(link.tools).sort(), tools);
  const skills = await rpc('skills/list', { cwds: [cwd] });
  assert(skills.data[0]?.skills?.some((skill) => skill.name === skillName));
  const { thread } = await rpc('thread/start', {
    cwd,
    ephemeral: true,
    sandbox: 'read-only',
  });
  return async (tool, args) => {
    const result = await rpc('mcpServer/tool/call', {
      server,
      threadId: thread.id,
      tool,
      arguments: args,
    });
    return JSON.parse(result.content[0].text);
  };
}
