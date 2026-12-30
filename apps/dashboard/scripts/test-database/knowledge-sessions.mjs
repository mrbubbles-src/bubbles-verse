import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';

export async function testKnowledgeSessions(t, db, port) {
  const actors = await knowledgeActors(db);
  for (const stage of ['dev', 'prod']) {
    await t.test('protected knowledge in ' + stage, () =>
      withKnowledgeLogin(db, port, stage, (pool) =>
        check(db, pool, stage, actors)
      )
    );
  }
}

async function check(db, pool, stage, { owner, member, outsider }) {
  const area = 'coding_vault_' + stage;
  const prefix = 'bv_vault_' + stage + '_knowledge_';
  const scoped = (type, actor, action) =>
    pool.begin(async (tx) => {
      await tx.unsafe('set local role ' + prefix + type);
      await tx.unsafe('set local search_path = ' + area + ',pg_catalog');
      if (actor)
        await tx`select set_config('bubbles.knowledge_user',${actor.id},true),
      set_config('bubbles.knowledge_session',${actor.session},true)`;
      return action(tx);
    });
  const denied = (work) => assert.rejects(work, { code: '42501' });
  const manage = (work) => scoped('manager', owner, work);
  const visible = (actor) =>
    scoped('reader', actor, async (tx) => {
      const spaces = await tx`select name from knowledge_spaces order by name`;
      const groups = await tx`select name from space_categories order by name`;
      const notes =
        await tx`select title from knowledge_revisions order by title`;
      return [
        ...spaces.map((x) => x.name),
        ...groups.map((x) => x.name),
        ...notes.map((x) => x.title),
      ];
    });
  const initial =
    await pool`select pg_backend_pid() as pid,current_user as who`;
  await denied(
    pool.unsafe(
      'set role bv_vault_' +
        (stage === 'dev' ? 'prod' : 'dev') +
        '_knowledge_reader'
    )
  );
  await denied(pool.unsafe('select id from ' + area + '.knowledge_spaces'));
  await denied(
    manage(
      (tx) => tx`insert into knowledge_spaces(name) values ('Not provisioned')`
    )
  );
  await db`insert into ${db(area)}.knowledge_owner("authUserId","githubProviderId")
    values (${owner.id},${owner.provider})`;
  const create = async (name) =>
    manage(async (tx) => {
      const [row] =
        await tx`insert into knowledge_spaces(name) values (${name}) returning id`;
      return row.id;
    });
  const first = await create('Alpha');
  const second = await create('Beta');
  const join = () =>
    manage(async (tx) => {
      const [row] =
        await tx`insert into space_memberships("spaceId","authUserId","githubProviderId")
      values (${second},${member.id},knowledge_invitee(${member.id})) returning id`;
      return row.id;
    });
  const memberId = await join();
  await denied(
    manage(
      (
        tx
      ) => tx`insert into space_memberships("spaceId","authUserId","githubProviderId")
    values (${first},${member.id},${outsider.provider})`
    )
  );
  await denied(
    scoped(
      'manager',
      outsider,
      (tx) => tx`insert into knowledge_spaces(name) values ('Other')`
    )
  );
  await denied(
    scoped(
      'manager',
      member,
      (tx) => tx`insert into space_grants values (${memberId},'read')`
    )
  );
  await manage(
    (tx) => tx`insert into space_grants values (${memberId},'suggest')`
  );
  assert.deepEqual(await visible(member), []);
  await manage(
    (tx) => tx`insert into space_grants values (${memberId},'read')`
  );
  for (const [space, name] of [
    [first, 'One'],
    [second, 'Two'],
  ]) {
    await manage(
      (tx) =>
        tx`insert into space_categories("spaceId",name) values (${space},${name})`
    );
    const [author] = await db`select id from ${db(area)}.space_memberships
      where "spaceId"=${space} and "authUserId"=${owner.id}`;
    const [item] =
      await db`insert into ${db(area)}.knowledge_items("spaceId","authorMembershipId")
      values (${space},${author.id}) returning id`;
    const [release] = await db`insert into ${db(area)}.knowledge_revisions(
        "spaceId","itemId","createdByMembershipId",title,"editorContent","serializedContent")
      values (${space},${item.id},${author.id},${name + ' article'},'{"blocks":[]}','Body') returning id`;
    await db`insert into ${db(area)}.knowledge_releases("spaceId","itemId","revisionId","releasedByMembershipId")
      values (${space},${item.id},${release.id},${author.id})`;
    await db`insert into ${db(area)}.knowledge_revisions(
      "spaceId","itemId","baseRevisionId","createdByMembershipId",title,"editorContent","serializedContent")
      values (${space},${item.id},${release.id},${author.id},'Unreleased','{"blocks":[]}','Private')`;
  }
  assert.deepEqual(await visible(owner), [
    'Alpha',
    'Beta',
    'One',
    'Two',
    'One article',
    'Two article',
  ]);
  const access = ['Beta', 'Two', 'Two article'];
  assert.deepEqual(await visible(member), access);
  await manage(
    (tx) =>
      tx`insert into space_categories("spaceId",name) values (${second},'Expansion')`
  );
  assert.deepEqual(await visible(member), [
    'Beta',
    'Expansion',
    'Two',
    'Two article',
  ]);
  await db`delete from ${db(area)}.space_categories where name='Expansion'`;
  const [withdrawn] =
    await db`delete from ${db(area)}.knowledge_releases where "spaceId"=${second} returning *`;
  assert.deepEqual(await visible(member), ['Beta', 'Two']);
  await db`insert into ${db(area)}.knowledge_releases ${db(withdrawn)}`;
  for (const actor of [
    null,
    outsider,
    { ...owner, session: member.session },
    { ...member, session: randomUUID() },
    { ...member, id: 'malformed' },
  ]) {
    assert.deepEqual(await visible(actor), []);
  }
  await denied(
    scoped(
      'reader',
      member,
      (tx) => tx`select "editorContent" from knowledge_revisions`
    )
  );
  await denied(
    scoped('reader', owner, (tx) => tx`select * from space_memberships`)
  );
  await scoped('reader', owner, async (tx) => {
    await tx`select set_config('bubbles.knowledge_credential','unverified',true)`;
    assert.equal((await tx`select name from knowledge_spaces`).length, 0);
  });
  await manage(async (tx) => {
    assert.equal(
      (
        await tx`update space_memberships set "revokedAt"=now()
      where "authUserId"=${owner.id} returning id`
      ).length,
      0
    );
    assert.equal(
      (
        await tx`delete from space_grants where action='release_internal' returning action`
      ).length,
      0
    );
  });
  await manage(
    (tx) =>
      tx`update knowledge_spaces set "archivedAt"=now() where id=${second}`
  );
  assert.deepEqual(await visible(member), []);
  await manage(
    (tx) => tx`update knowledge_spaces set "archivedAt"=null where id=${second}`
  );
  assert.deepEqual(await visible(member), access);
  await manage(
    (tx) =>
      tx`delete from space_grants where "membershipId"=${memberId} and action='read'`
  );
  assert.deepEqual(await visible(member), []);
  await manage(
    (tx) => tx`insert into space_grants values (${memberId},'read')`
  );
  assert.deepEqual(await visible(member), access);
  await manage(
    (tx) =>
      tx`update space_memberships set "revokedAt"=now() where id=${memberId}`
  );
  assert.deepEqual(await visible(member), []);
  const replacement = await join();
  assert.notEqual(replacement, memberId);
  assert.deepEqual(await visible(member), []);
  await manage(
    (tx) => tx`insert into space_grants values (${replacement},'read')`
  );
  assert.deepEqual(await visible(member), access);
  await db`update auth.sessions set not_after=now() where id=${member.session}`;
  assert.deepEqual(await visible(member), []);
  await db`update auth.sessions set not_after=null where id=${member.session}`;
  await db`update private.dashboard_github_allowlist set dashboard_access=false where github_username='member'`;
  assert.deepEqual(await visible(member), []);
  await db`update private.dashboard_github_allowlist set dashboard_access=true where github_username='member'`;
  assert.deepEqual(await visible(member), access);
  const [after] = await pool`select pg_backend_pid() as pid,current_user as who,
    nullif(current_setting('bubbles.knowledge_user',true),'') as actor,
    nullif(current_setting('bubbles.knowledge_session',true),'') as session`;
  assert.deepEqual(after, { ...initial[0], actor: null, session: null });
}
