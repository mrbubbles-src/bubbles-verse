import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { readMigrationFiles } from 'drizzle-orm/migrator';

import { checkHistory } from '../check-migrations.mts';
import { withTestDatabase } from './cluster.mjs';

const through = '0014_vault_category_icons';
const stages = ['dev', 'prod'];
const files = readMigrationFiles({
  migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
});

async function pending(db) {
  const rows =
    await db`select hash,created_at from drizzle.__dashboard_migrations order by created_at`;
  const [meta] =
    await db`select obj_description('drizzle.__dashboard_migrations'::regclass, 'pg_class') as comment`;
  return checkHistory(files, rows, meta.comment);
}

async function seed(db) {
  await db`insert into public.profiles(id,"authUserId","displayName",slug,email,role,bio)
    values ('legacy',gen_random_uuid()::text,'Example Author','example-author','legacy@example.invalid','guest_author','Bio')`;
  await db`insert into public.profile_social_links("profileId",platform,url)
    values('legacy','website','https://example.invalid')`;
  for (const stage of stages) {
    const vault = db('coding_vault_' + stage);
    await db`insert into ${vault}.vault_categories(id,name,slug,"iconKey")
      values ('root','Root','root','react')`;
    await db`insert into ${vault}.vault_categories(id,name,slug,"parentId")
      values ('live','Guide','guide','root'),('draft','Private draft','draft','root')`;
    for (const moduleName of ['vault', 'blog']) {
      const isVault = moduleName === 'vault';
      const area = isVault ? vault : db('blog_' + stage);
      await db`insert into ${area}.content_items(id,"appModuleId","contentType",title,slug,
        description,"serializedContent","editorContent","authorProfileId","createdByProfileId","updatedByProfileId")
        select item,m.id,${isVault ? 'vault_entry' : 'blog_post'},${stage}||item,
          case when ${isVault} then 'root/'||folder||'/example' else item end,'Summary '||item,
          '## Example '||item,'{"blocks":[{"type":"paragraph","data":{"text":"Editorial state"}}]}',
          'legacy','fixture-owner','fixture-owner'
        from public.app_modules m, (values ('live','guide'), ('draft','draft')) s(item,folder)
        where m.slug=${moduleName}`;
      await db`insert into ${area}.content_item_tags("contentItemId",tag)
        values('live','published-tag'), ('draft','unpublished-tag')`;
      if (isVault)
        await db`insert into ${vault}.vault_entries("contentItemId","primaryCategoryId")
          values ('live','live'),('draft','draft')`;
      await db`update ${area}.content_items set status='published',"publishedAt"=now() where id='live'`;
    }
  }
}

async function snapshot(db) {
  const tables = ['public.profiles', 'public.profile_social_links'];
  for (const stage of stages) {
    const vault = 'coding_vault_' + stage;
    for (const area of [vault, 'blog_' + stage])
      tables.push(area + '.content_items', area + '.content_item_tags');
    tables.push(vault + '.vault_entries', vault + '.vault_categories');
  }
  const state = {};
  for (const table of tables) {
    const [row] =
      await db`select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) as records from ${db(table)} t`;
    assert.ok(row.records?.length, table);
    state[table] = row.records;
  }
  return state;
}

async function verifyReader(db, stage) {
  await db.begin(async (tx) => {
    const area = tx('coding_vault_' + stage);
    await tx`set local role ${tx('bv_vault_' + stage + '_reader')}`;
    const rows = await tx`select c.slug,c.title,t.tag,k.name,p."displayName"
      from ${area}.content_items c join ${area}.content_item_tags t on t."contentItemId"=c.id
      join ${area}.vault_entries e on e."contentItemId"=c.id
      join ${area}.vault_categories k on k.id=e."primaryCategoryId"
      join public.profiles p on p.id=c."authorProfileId"`;
    assert.deepEqual(
      [...rows],
      [
        {
          slug: 'root/guide/example',
          title: stage + 'live',
          tag: 'published-tag',
          name: 'Guide',
          displayName: 'Example Author',
        },
      ]
    );
  });
}

async function verifyLegacy(db, before) {
  assert.deepEqual(await snapshot(db), before);
  for (const stage of stages) {
    await verifyReader(db, stage);
    const rollback = new Error('Undo test edit');
    await assert.rejects(
      db.begin(async (tx) => {
        const area = tx('coding_vault_' + stage);
        await tx`set local role ${tx('bv_vault_' + stage + '_writer')}`;
        const updated = await tx`update ${area}.content_items
        set status='published',"publishedAt"=now(),title='Revised' where id='draft' returning title`;
        assert.deepEqual([...updated], [{ title: 'Revised' }]);
        throw rollback;
      }),
      (error) => error === rollback
    );
  }
}

export async function testKnowledgeUpgrade() {
  await withTestDatabase(
    async (db, _port, upgrade) => {
      await seed(db);
      const before = await snapshot(db);
      await verifyLegacy(db, before);
      const remaining = await pending(db);
      assert.deepEqual(remaining, files.slice(15));
      const last = remaining.at(-1)?.folderMillis;
      assert.ok(Number.isSafeInteger(last));
      // Fail on the final journal write. Exercise a real Drizzle transaction and
      // verify that earlier DDL and permission changes did not survive rollback.
      await db.unsafe(
        'alter table drizzle.__dashboard_migrations add constraint stop_upgrade check(created_at <> ' +
          last +
          ')'
      );
      await assert.rejects(
        upgrade(),
        (error) => (error.cause ?? error).constraint_name === 'stop_upgrade'
      );
      await db`alter table drizzle.__dashboard_migrations drop constraint stop_upgrade`;
      assert.deepEqual(await pending(db), remaining);
      for (const stage of stages) {
        const [state] =
          await db`select to_regclass(${'coding_vault_' + stage + '.knowledge_spaces'}) as spaces,
        to_regrole(${'bv_vault_' + stage + '_knowledge_agent'}) as agent`;
        assert.deepEqual(state, { spaces: null, agent: null });
      }
      await verifyLegacy(db, before);
      await upgrade();
      assert.deepEqual(await pending(db), []);
      await verifyLegacy(db, before);
      await upgrade();
      assert.deepEqual(await pending(db), []);
      await verifyLegacy(db, before);
      for (const stage of stages) {
        const area = db('coding_vault_' + stage);
        const [state] =
          await db`select exists(select from ${area}.knowledge_spaces) as spaces,
        exists(select from ${area}.knowledge_owner) as owner,
        exists(select from ${area}.knowledge_credentials) as credentials,
        exists(select from ${area}.publication_proposals) as proposals`;
        assert.ok(Object.values(state).every((value) => value === false));
        const rows =
          await db`select "itemId",slug,"articleType" from ${area}.knowledge_published(null)`;
        assert.deepEqual(
          [...rows],
          [
            {
              itemId: 'live',
              slug: 'root/guide/example',
              articleType: 'knowledge_article',
            },
          ]
        );
      }
    },
    { through }
  );
}
