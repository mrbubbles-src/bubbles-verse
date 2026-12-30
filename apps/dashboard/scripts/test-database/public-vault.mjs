import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';

import { withTestDatabase } from './cluster.mjs';
import { withLocalReader } from './reader.mjs';

const publicSlug = 'first/guides/page';
const privateSlug = 'second/notes/page';
const internalId = randomUUID();
const privateIds = Array.from({ length: 4 }, () => randomUUID());
const proposalIds = Array.from({ length: 3 }, () => randomUUID());
const hidden = new RegExp(
  [
    'HiddenFixture',
    'RawEditorOnly',
    'CategoryDescriptionOnly',
    'ProtectedOnly',
    ...privateIds,
    ...proposalIds,
  ].join('|')
);

async function seedInternalRelease(db) {
  const [space, member, category, revision] = privateIds;
  await db`insert into coding_vault_prod.knowledge_spaces(id,name)
    values (${space},'ProtectedOnlySpace')`;
  await db`insert into coding_vault_prod.space_memberships(id,"spaceId","authUserId","githubProviderId")
    values (${member},${space},gen_random_uuid(),'9001')`;
  await db`insert into coding_vault_prod.space_categories(id,"spaceId",name)
    values (${category},${space},'ProtectedOnlyGroup')`;
  await db`insert into coding_vault_prod.knowledge_items(id,"spaceId","authorMembershipId")
    values (${internalId},${space},${member})`;
  await db`insert into coding_vault_prod.knowledge_revisions(
      id,"spaceId","itemId","createdByMembershipId","categoryId",title,description,
      "editorContent","serializedContent",tags,sources)
    values (${revision},${space},${internalId},${member},${category},'ProtectedOnlyTitle',
      'ProtectedOnlyDescription','{"blocks":[],"extra":"ProtectedOnlyState"}',
      'ProtectedOnlyBody','{ProtectedOnlyTag}','{ProtectedOnlySource}')`;
  await db`insert into coding_vault_prod.knowledge_releases(
      "itemId","spaceId","revisionId","releasedByMembershipId")
    values (${internalId},${space},${revision},${member})`;
}

async function seedUnapprovedProposal(db) {
  const [credential, proposal, version] = proposalIds;
  await db`insert into coding_vault_prod.knowledge_credentials(id,"authUserId","githubProviderId",
    label,audience,digest,"expiresAt") values(${credential},gen_random_uuid(),'4432',
    'ProtectedOnlyClient','mcp',repeat('1',64),now()+interval '1 day')`;
  const document = {
    articleType: 'development_insight',
    categoryId: 'first-note',
    slug: 'first/guides/pending',
    title: 'ProtectedOnlyHeading',
    description: 'ProtectedOnlySummary',
    tags: ['ProtectedOnlyTag'],
    markdown: 'ProtectedOnlyDraft',
    editorContent: { blocks: [] },
    serializedContent: 'ProtectedOnlyReview',
  };
  await db`insert into coding_vault_prod.publication_versions(id,"proposalId","actorId",document)
    values(${version},${proposal},gen_random_uuid(),${JSON.stringify(document)}::jsonb)`;
  await db`insert into coding_vault_prod.publication_proposals(id,"credentialId","requestId","payloadHash",
    reason,"originalId","candidateId") values(${proposal},${credential},gen_random_uuid(),repeat('2',64),
      'ProtectedOnlyReason',${version},${version})`;
}

async function seed(db, id, label, slug) {
  const [parent, child] = slug.split('/');
  await db`insert into public.profiles(id,"authUserId","displayName",slug,email,role,bio)
    values (${id},gen_random_uuid()::text,${label + 'Author'},${id},${id + '@example.invalid'},'guest_author',${label + 'Bio'})`;
  await db`insert into public.profile_social_links("profileId",platform,url)
    values(${id},'website',${'https://example.invalid/' + label})`;
  await db`insert into coding_vault_prod.vault_categories (id,name,slug,"iconKey",description)
    values (${parent},${label + 'Heading'},${parent},'react','CategoryDescriptionOnly')`;
  await db`insert into coding_vault_prod.vault_categories(id,name,slug,"parentId")
    values(${id},${label + 'Group'},${child},${parent})`;
  await db`insert into coding_vault_prod.content_items
    (id,"appModuleId","contentType",title,slug,description,"serializedContent","editorContent",
     "authorProfileId","createdByProfileId","updatedByProfileId")
    select ${id},id,'vault_entry',${label + 'Title'},${slug},${label + 'Summary'},
      ${'## ' + label + 'Section\n\n' + label + 'Body'},'{"blocks":[{"data":{"text":"RawEditorOnly"}}]}',
      ${id},'fixture-owner','fixture-owner' from public.app_modules where slug='vault'`;
  await db`insert into coding_vault_prod.vault_entries("contentItemId","primaryCategoryId")
    values (${id},${id})`;
  await db`insert into coding_vault_prod.content_item_tags("contentItemId",tag)
    values(${id},${label + 'Tag'})`;
}

async function snapshot(origin, live) {
  const result = {};
  async function read(path, flight = false) {
    const response = await fetch(origin + path + (flight ? '?_rsc' : ''), {
      headers: flight ? { RSC: '1' } : {},
      redirect: 'error',
    });
    const text = await response.text();
    assert.doesNotMatch(text, hidden, path);
    assert.doesNotMatch(JSON.stringify([...response.headers]), hidden, path);
    if (!path.includes(internalId)) {
      assert(!text.includes(internalId), path);
      assert(!JSON.stringify([...response.headers]).includes(internalId), path);
    }
    if (flight)
      assert.match(response.headers.get('content-type'), /text\/x-component/);
    if (!live) assert.doesNotMatch(text, /PublishedFixture/, path);
    return { status: response.status, text };
  }

  for (const path of [
    '/sitemap.xml',
    '/robots.txt',
    '/llms.txt',
    '/api/vault/categories',
    '/api/auth/user',
    '/de/guide.md',
    '/en/guide.md',
  ]) {
    const { status, text } = await read(path);
    assert.equal(status, 200, path);
    result[path] = text;
  }
  const paths = [
    ...result['/sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g),
  ].map(([, url]) => new URL(url).pathname);
  assert.deepEqual(paths, [
    '/de',
    '/en',
    '/de/vault',
    '/en/vault',
    ...(live ? ['/de/vault/' + publicSlug, '/en/vault/' + publicSlug] : []),
  ]);
  assert.deepEqual(
    JSON.parse(result['/api/vault/categories']),
    live
      ? [
          {
            id: 'first-note',
            name: 'PublishedFixtureGroup',
            slug: 'guides',
            order: 0,
          },
        ]
      : []
  );

  for (const lang of ['de', 'en']) {
    for (const suffix of [
      '',
      '/vault',
      '/vault/' + publicSlug,
      '/vault/' + privateSlug,
      '/vault/' + internalId,
      '/vault/first/guides/pending',
      '/vault/unknown/notes/page',
    ]) {
      const path = '/' + lang + suffix;
      const article = suffix.startsWith('/vault/');
      const visible = live && suffix === '/vault/' + publicSlug;
      const html = await read(path);
      const rsc = await read(path, true);
      // Flight chunks can arrive in a different order. Compare public metadata
      // and assert the actual body markers in both representations.
      result[path] = [
        html.status,
        rsc.status,
        ...html.text.matchAll(
          /<(?:meta|link rel="(?:canonical|alternate)")[^>]*>/g
        ),
      ].map(String);
      if (!article || visible) {
        for (const response of [html, rsc]) {
          assert.equal(response.status, 200, path);
          if (live) assert.match(response.text, /PublishedFixtureTitle/, path);
          if (visible) {
            for (const field of ['Author', 'Section', 'Body', 'Summary'])
              assert.ok(
                response.text.includes('PublishedFixture' + field),
                path + ' ' + field
              );
          }
        }
        if (visible) {
          assert.ok(html.text.includes('rel="canonical"'));
          assert.ok(html.text.includes('/api/og' + path));
          assert.match(html.text, /hrefLang="de"/);
          assert.match(html.text, /hrefLang="en"/);
        }
      } else {
        assert.ok([200, 404].includes(html.status));
        assert.match(html.text, /name="robots" content="noindex"/);
        assert.match(rsc.text, /NEXT_HTTP_ERROR_FALLBACK;404/);
      }
      if (article) {
        const card = await fetch(origin + '/api/og' + path, {
          redirect: 'error',
        });
        assert.equal(card.status, visible ? 200 : 404, path);
        const bytes = await card.arrayBuffer();
        if (visible) assert.match(card.headers.get('content-type'), /^image\//);
        else assert.equal(bytes.byteLength, 0);
        result['og' + path] = createHash('sha256')
          .update(new Uint8Array(bytes))
          .digest('hex');
      }
    }
  }
  return result;
}

test('public Vault responses follow only the released publication', async () => {
  await withTestDatabase((db, port) =>
    withLocalReader(db, port, async (origin) => {
      const empty = await snapshot(origin, false);
      await seed(db, 'first-note', 'PublishedFixture', publicSlug);
      await seed(db, 'second-note', 'HiddenFixture', privateSlug);
      assert.deepEqual(await snapshot(origin, false), empty);
      await db`update coding_vault_prod.content_items set status='published',"publishedAt"=now() where id='first-note'`;
      const visible = await snapshot(origin, true);
      await seedInternalRelease(db);
      await seedUnapprovedProposal(db);
      assert.deepEqual(await snapshot(origin, true), visible);
      await db`update coding_vault_prod.content_items set title='HiddenFixtureChanged' where id='second-note'`;
      assert.deepEqual(await snapshot(origin, true), visible);
      await db`update coding_vault_prod.content_items set status='draft',"publishedAt"=null where id='first-note'`;
      assert.deepEqual(await snapshot(origin, false), empty);
      for (const path of ['image-upload', 'save-entry']) {
        const response = await fetch(origin + '/api/vault/' + path, {
          method: 'POST',
          headers: { origin },
        });
        assert.equal(response.status, 503, path);
      }
    })
  );
});
