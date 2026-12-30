import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';

import { importDocument } from '../../lib/vault/knowledge/markdown';
import { runSpaceCommand } from '../../lib/vault/knowledge/spaces';
import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';
import { agentFor, connection } from './knowledge-credentials.mjs';
import { execute } from './knowledge-public.mjs';

const topics = [
  'database pagination',
  'cache invalidation',
  'request latency',
  'connection pooling',
  'index maintenance',
  'queue throughput',
];

function document(name, number, edition) {
  const title = name + ' ' + edition + ' ' + number;
  const lines = Array.from({ length: 4 + (number % 28) }, (_, line) => {
    const topic = topics[(number + line * 5) % topics.length];
    const sample = 'worker' + ((number * 11 + line) % 97);
    return line % 2
      ? `Compare ${topic} in ${sample} before and after the change at ${line + 1} concurrent requests.`
      : `Für ${topic} misst ${sample} die Antwortzeit in einer Serie mit ${number + line} Zugriffen.`;
  });
  const body =
    '## ' +
    title +
    '\n\n' +
    lines.join(' ') +
    '\n\n## Check\n\noperation' +
    number +
    'probe';
  return { title, ...importDocument(body) };
}

async function insert(db, spaceId, memberId, rows) {
  const result = await db`insert into coding_vault_dev.knowledge_revisions
    (id,"spaceId","itemId","baseRevisionId","createdByMembershipId",title,"editorContent","serializedContent",tags)
    select id,${spaceId},"itemId","baseRevisionId",${memberId},title,"editorContent","serializedContent",array['service']
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as r(id uuid, "itemId" uuid, "baseRevisionId" uuid,
      title text, "editorContent" jsonb, "serializedContent" text)`;
  assert.equal(result.count, rows.length);
}

async function seed(db, owner, reader, name) {
  const { spaceId } = await runSpaceCommand(owner, {
    action: 'create_space',
    name,
  });
  const [member] =
    await db`select id from coding_vault_dev.space_memberships where "spaceId"=${spaceId}`;
  if (reader.principal.userId !== owner.principal.userId)
    await runSpaceCommand(owner, {
      action: 'add_member',
      spaceId,
      userId: reader.principal.userId,
      actions: ['read'],
    });
  const { token } = await connection(reader, {
    action: 'issue',
    label: name,
    audience: 'api',
    assignments: [{ spaceId, actions: ['read'] }],
  });
  let rows =
    await db`insert into coding_vault_dev.knowledge_items ("spaceId","authorMembershipId")
    select ${spaceId},${member.id} from generate_series(1,500) returning id as "itemId"`;
  const live = new Set();
  for (const edition of ['Superseded', 'Replaced', 'Current', 'Unreleased']) {
    rows = rows.map(({ itemId, id }, number) => ({
      id: randomUUID(),
      itemId,
      baseRevisionId: id ?? null,
      ...document(name, number, edition),
    }));
    await insert(db, spaceId, member.id, rows);
    if (edition === 'Current') {
      for (const row of rows) live.add(row.id);
      await db`insert into coding_vault_dev.knowledge_releases ("spaceId","itemId","revisionId","releasedByMembershipId")
        select "spaceId","itemId",id,${member.id} from coding_vault_dev.knowledge_revisions
        where "spaceId"=${spaceId} and id in ${db([...live])}`;
    }
  }
  return {
    name,
    spaceId,
    token,
    live,
    memberId: member.id,
    sample: rows.slice(0, 100),
  };
}

// Measure the same insert including transfer and constraints. Roll back each sample.
async function writes(db, { spaceId, memberId, sample }) {
  const rollback = new Error('Sample complete');
  const times = [];
  for (let i = 0; i < 6; i++) {
    const rows = sample.map((row) => ({ ...row, id: randomUUID() }));
    await assert.rejects(
      db.begin(async (tx) => {
        const start = performance.now();
        await insert(tx, spaceId, memberId, rows);
        if (i) times.push(performance.now() - start);
        throw rollback;
      }),
      (error) => error === rollback
    );
  }
  return Math.round(times.sort((a, b) => a - b)[2]);
}

async function measure(db, client, spaces) {
  await db`analyze coding_vault_dev.knowledge_revisions`;
  await db`analyze coding_vault_dev.knowledge_releases`;
  const times = [];
  const pages = [];
  const readers = spaces.map(({ token }) =>
    agentFor('development', client, token)
  );
  for (let round = 0; round < 5; round++) {
    const pair = await Promise.all(
      spaces.map(async ({ spaceId, live }, index) => {
        const other = spaces[1 - index];
        const target = { kind: 'internal', spaceId };
        const search = (args) =>
          execute(readers[index], 'search_vault', { target, ...args });
        if (!round)
          await assert.rejects(
            search({
              target: { ...target, spaceId: other.spaceId },
              query: 'service',
            }),
            (error) => error.reason === 'not_found'
          );
        const results = [];
        for (const [query, expected] of [
          ['database pagination', 5],
          ['operation490probe', 1],
          ['Superseded', 0],
          ['Unreleased', 0],
          [other.name, 0],
        ]) {
          const start = performance.now();
          const page = await search({ query });
          if (round) times.push(performance.now() - start);
          assert.equal(page.results.length, expected);
          for (const row of page.results) assert(live.has(row.revisionId));
          assert.equal(Boolean(page.nextCursor), expected === 5);
          results.push(page);
        }
        return results;
      })
    );
    if (!round) pages.push(...pair);
    else assert.deepEqual(pair, pages);
  }
  // Two readers, four measured rounds and five queries per round.
  assert.equal(times.length, 40);
  times.sort((a, b) => a - b);
  return {
    pages,
    measurements: {
      medianMs: Math.round((times[19] + times[20]) / 2),
      p95Ms: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
      maxMs: Math.round(times.at(-1)),
      insert100Ms: await writes(db, spaces[0]),
    },
  };
}

export async function mixedSearch(db, port, upgrade) {
  const actors = await knowledgeActors(db);
  await db`insert into coding_vault_dev.knowledge_owner ("authUserId","githubProviderId")
    values (${actors.owner.id},${actors.owner.provider})`;
  await withKnowledgeLogin(db, port, 'dev', async (client) => {
    const session = ({ id, session }) => ({
      stage: 'development',
      client,
      principal: { userId: id, sessionId: session },
    });
    const owner = session(actors.owner);
    const spaces = [
      await seed(db, owner, owner, 'North'),
      await seed(db, owner, session(actors.member), 'South'),
    ];
    await withKnowledgeLogin(
      db,
      port,
      'dev',
      async (_, url) => {
        const pool = postgres(url, {
          max: 2,
          max_pipeline: 1,
          prepare: false,
          onnotice: () => {},
        });
        try {
          const before = await measure(db, pool, spaces);
          await upgrade();
          const after = await measure(db, pool, spaces);
          assert.deepEqual(after.pages, before.pages);
          const [stats] =
            await db`select count(*) as count,round(avg(octet_length("serializedContent"))) as bytes,
          round(avg(pg_column_size("bodyTerms"))) as terms from coding_vault_dev.knowledge_revisions`;
          assert.equal(Number(stats.count), 4000);
          console.log(
            'Matching pages with two accounts, two scoped spaces, 1,000 releases and 4,000 revisions.',
            stats
          );
          console.table({
            baseline: before.measurements,
            current: after.measurements,
          });
        } finally {
          await pool.end();
        }
      },
      true
    );
  });
}
