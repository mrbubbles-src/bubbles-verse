import assert from 'node:assert/strict';
import process from 'node:process';

import { withTestDatabase } from './cluster.mjs';
import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';
import { agentFor, connection } from './knowledge-credentials.mjs';
import { execute } from './knowledge-public.mjs';
import { mixedSearch } from './knowledge-search-mixed.mjs';

// Each article has a distinct code identifier and the same bounded body.
// This intentionally measures text processing with a controlled vocabulary.
const body =
  '## Example\n\n' +
  'Stable ordering before pagination in the database limits the number of rows sent to the frontend. '.repeat(
    18
  );

async function seed(db, owner) {
  await db`insert into coding_vault_dev.knowledge_owner ("authUserId","githubProviderId")
    values (${owner.id},${owner.provider})`;
  const [space] =
    await db`insert into coding_vault_dev.knowledge_spaces (name) values ('Synthetic') returning id`;
  const [category] =
    await db`insert into coding_vault_dev.space_categories ("spaceId",name)
    values (${space.id},'Examples') returning id`;
  const [member] =
    await db`select id from coding_vault_dev.space_memberships where "spaceId"=${space.id}`;
  await db`with items as (
    insert into coding_vault_dev.knowledge_items ("spaceId","authorMembershipId")
    select ${space.id},${member.id} from generate_series(1,1000) returning id
  ), revisions as (
    insert into coding_vault_dev.knowledge_revisions
      ("spaceId","itemId","createdByMembershipId","categoryId",title,"editorContent","serializedContent",tags)
    select ${space.id},id,${member.id},${category.id},'Example '||row_number() over(),
      '{"blocks":[]}',${body}||' route_handler_'||row_number() over(),array['database'] from items
    returning id,"itemId"
  ) insert into coding_vault_dev.knowledge_releases ("spaceId","itemId","revisionId","releasedByMembershipId")
    select ${space.id},"itemId",id,${member.id} from revisions`;
  return { spaceId: space.id, categoryId: category.id };
}

async function measure(db, agent, { spaceId, categoryId }) {
  await db`analyze coding_vault_dev.knowledge_revisions`;
  await db`analyze coding_vault_dev.knowledge_releases`;
  const cases = [
    { filter: { query: 'route_handler_999' }, hits: 1, more: false },
    { filter: { query: 'database pagination' }, hits: 5, more: true },
    { filter: { query: 'NoSuchTerm' }, hits: 0, more: false },
    { filter: { categoryId }, hits: 5, more: true },
  ];
  const target = { kind: 'internal', spaceId };
  const data = [];
  for (const { filter, hits, more } of cases) {
    const input = { target, ...filter, limit: 5 };
    const run = () => execute(agent, 'search_vault', input);
    const page = await run();
    assert.equal(page.results.length, hits);
    assert.equal(Boolean(page.nextCursor), more);
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      const result = await run();
      samples.push(performance.now() - start);
      assert.deepEqual(result, page);
    }
    data.push({
      name: filter.query ?? 'Category',
      page,
      median: Math.round(samples.sort((a, b) => a - b)[2]),
    });
  }
  return data;
}

await withTestDatabase(
  async (db, port, upgrade) => {
    if (process.argv.includes('--mixed')) return mixedSearch(db, port, upgrade);
    const { owner } = await knowledgeActors(db);
    const target = await seed(db, owner);
    await withKnowledgeLogin(db, port, 'dev', async (client) => {
      const stage = 'development';
      const session = {
        stage,
        client,
        principal: { userId: owner.id, sessionId: owner.session },
      };
      const { token } = await connection(session, {
        action: 'issue',
        label: 'Search fixture',
        audience: 'api',
        assignments: [{ spaceId: target.spaceId, actions: ['read'] }],
      });
      await withKnowledgeLogin(
        db,
        port,
        'dev',
        async (agentClient) => {
          const agent = agentFor(stage, agentClient, token);
          const before = await measure(db, agent, target);
          await upgrade();
          const after = await measure(db, agent, target);
          assert.deepEqual(
            after.map((row) => row.page),
            before.map((row) => row.page)
          );
          const [storage] =
            await db`select count(*) as count,round(avg(octet_length("serializedContent"))) as bytes,
        round(avg(pg_column_size("bodyTerms"))) as terms from coding_vault_dev.knowledge_revisions`;
          assert.equal(Number(storage.count), 1000);
          console.log(
            'Matching pages on 1,000 releases. Average bytes per body:',
            storage.bytes,
            'and per stored search vector:',
            storage.terms
          );
          console.table(
            after.map(({ name, median }, i) => ({
              query: name,
              baselineMs: before[i].median,
              currentMs: median,
            }))
          );
        },
        true
      );
    });
  },
  { through: '0029_vault_readable_categories' }
);
