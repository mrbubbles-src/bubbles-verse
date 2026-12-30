import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import process from 'node:process';

import { spaceCommand } from '../../lib/vault/knowledge/space-command';
import { runSpaceCommand } from '../../lib/vault/knowledge/spaces';
import { withTestDatabase } from './cluster.mjs';
import { testKnowledgeAccess } from './knowledge-access.mjs';
import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';
import { testApi } from './knowledge-api.mjs';
import { testApproval } from './knowledge-approval.mjs';
import { testCodexOAuth } from './knowledge-codex-oauth.mjs';
import { testCodex } from './knowledge-codex.mjs';
import { testCredentials } from './knowledge-credentials.mjs';
import { testLoginIsolation, testReinvite } from './knowledge-isolation.mjs';
import { testConsent } from './knowledge-oauth-consent.mjs';
import { testOAuthHttp } from './knowledge-oauth-http.mjs';
import { testInstalledPlugin } from './knowledge-plugin.mjs';
import { testPublicProposals } from './knowledge-public-proposals.mjs';
import { testPublicReview } from './knowledge-public-review.mjs';
import { testPublicRead } from './knowledge-public.mjs';
import { testReferences } from './knowledge-references.mjs';
import { testRestrictions } from './knowledge-restrictions.mjs';
import { testRetrieval } from './knowledge-retrieval.mjs';
import { testReview } from './knowledge-review.mjs';
import { testSubmissions } from './knowledge-submissions.mjs';

await withTestDatabase(async (db, port) => {
  const actors = await knowledgeActors(db);
  for (const scope of ['dev', 'prod']) {
    await withKnowledgeLogin(db, port, scope, async (client, sessionUrl) => {
      const stage = scope === 'dev' ? 'development' : 'production';
      const sessionFor = ({ id, session }) => ({
        stage,
        client,
        principal: { userId: id, sessionId: session },
      });
      const owner = sessionFor(actors.owner);
      const member = sessionFor(actors.member);
      const outsider = sessionFor(actors.outsider);
      const status = (reason) => (error) => error.reason === reason;
      const run = (session, args) =>
        runSpaceCommand(session, spaceCommand.parse(args));
      const manage = (args) => run(owner, args);
      const list = { action: 'list' };
      const create = { action: 'create_space', name: 'Workspace' };
      await assert.rejects(
        run({ ...owner, client: db }, list),
        status('unavailable')
      );
      await assert.rejects(
        run(
          { ...owner, stage: scope === 'dev' ? 'production' : 'development' },
          list
        ),
        status('unavailable')
      );
      await assert.rejects(manage(create), status('not_found'));
      const area = 'coding_vault_' + scope;
      await db`insert into ${db(area)}.knowledge_owner("authUserId","githubProviderId")
        values (${actors.owner.id},${actors.owner.provider})`;
      const { spaceId } = await manage(create);
      const other = await manage({ ...create, name: 'Separate' });
      await manage({ action: 'rename_space', spaceId, name: 'Updated' });
      assert.deepEqual(await run(member, list), { spaces: [] });
      await assert.rejects(run(outsider, create), status('not_found'));
      const grant = {
        action: 'add_member',
        spaceId,
        userId: actors.member.id,
        actions: ['read', 'suggest', 'release_internal'],
      };
      await assert.rejects(
        manage({ ...grant, userId: randomUUID() }),
        status('not_found')
      );
      const { membershipId } = await manage(grant);
      await withKnowledgeLogin(
        db,
        port,
        scope,
        async (agentClient, agentUrl) => {
          const context = {
            db,
            area,
            member,
            owner,
            outsider,
            spaceId,
            other,
            agentClient,
            agentUrl,
            sessionUrl,
            manage,
            membershipId,
          };
          await testKnowledgeAccess(context, scope);
          await testCredentials(context);
          await testLoginIsolation(context, scope);
          await testSubmissions(context);
          await testReview(context);
          await testApi(context);
          await testPublicRead(context);
          await testReferences(context);
          const records = await testPublicProposals(context);
          await testPublicReview(context, records);
          await testRestrictions(context);
          await testConsent(context);
          if (scope === 'dev') await testOAuthHttp(context);
          if (scope === 'dev' && process.argv.includes('--codex')) {
            await testCodexOAuth(context);
            await testCodex(context);
          }
          if (scope === 'dev' && process.argv.includes('--plugin'))
            await testInstalledPlugin(context);
          if (scope === 'dev' && process.argv.includes('--approvals'))
            await testApproval(context);
          const library = await manage({
            action: 'create_space',
            name: 'Search fixture',
          });
          const libraryMember = await manage({ ...grant, ...library });
          const isolated = {
            ...context,
            ...library,
            membershipId: libraryMember.membershipId,
          };
          await testRetrieval(isolated);
          await testReinvite(isolated, grant);
        },
        true
      );
      assert.deepEqual(await run(member, list), {
        spaces: [{ id: spaceId, name: 'Updated' }],
      });
      await assert.rejects(
        run(member, { action: 'categories', spaceId: other.spaceId }),
        status('not_found')
      );
      await assert.rejects(
        run(member, { action: 'manage', spaceId }),
        status('not_found')
      );
      const category = {
        action: 'create_category',
        spaceId,
        name: 'Project',
        sortOrder: 1,
        parentId: null,
      };
      const root = await manage(category);
      const child = await manage({
        ...category,
        parentId: root.categoryId,
        name: 'App',
        sortOrder: 2,
      });
      await manage({
        ...category,
        action: 'edit_category',
        categoryId: child.categoryId,
        parentId: root.categoryId,
        name: 'Renamed',
        sortOrder: 2,
      });
      const tree = await run(member, { action: 'categories', spaceId });
      assert.deepEqual(
        tree.categories.map((c) => c.name),
        ['Project', 'Renamed']
      );
      assert.equal(tree.categories[1].id, child.categoryId);
      await assert.rejects(
        manage({
          ...category,
          spaceId: other.spaceId,
          parentId: root.categoryId,
        }),
        status('invalid')
      );
      await assert.rejects(
        manage({ ...category, parentId: child.categoryId }),
        status('invalid')
      );
      const edit = {
        action: 'set_grants',
        spaceId,
        membershipId,
        expected: grant.actions,
        actions: ['read', 'suggest'],
      };
      await manage(edit);
      await assert.rejects(
        manage({ ...edit, actions: ['read', 'release_internal'] }),
        status('conflict')
      );
      const overview = await manage({ action: 'manage', spaceId });
      assert.deepEqual(
        overview.members.find((m) => m.membershipId === membershipId)?.actions,
        ['read', 'suggest']
      );
      await manage({ action: 'set_archived', spaceId, archived: true });
      assert.deepEqual(await run(member, list), { spaces: [] });
      await manage({ action: 'set_archived', spaceId, archived: false });
      await manage({ action: 'revoke_member', spaceId, membershipId });
      await assert.rejects(manage(edit), status('not_found'));
      assert.deepEqual(await run(member, list), { spaces: [] });
      console.log(
        'Verified dynamic spaces, tree, grant conflicts and revocation in',
        stage
      );
    });
  }
});
