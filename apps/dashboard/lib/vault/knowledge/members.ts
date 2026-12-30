import 'server-only';

import { and, eq, isNull, sql } from 'drizzle-orm';

import type { KnowledgeContext } from './database';
import type { SpaceCommand } from './space-command';
import { KnowledgeError } from './database';

type MemberCommand = Extract<
  SpaceCommand,
  { action: 'add_member' | 'set_grants' | 'revoke_member' }
>;

export async function activeMembers(
  { tx, tables }: KnowledgeContext,
  spaceId: string
) {
  const { memberships: m, grants: g } = tables;
  return tx
    .select({
      membershipId: m.id,
      userId: m.authUserId,
      actions: sql<
        string[]
      >`coalesce(array_agg(${g.action} order by ${g.action}) filter(where ${g.action} is not null),'{}')`,
    })
    .from(m)
    .leftJoin(g, eq(g.membershipId, m.id))
    .where(and(eq(m.spaceId, spaceId), isNull(m.revokedAt)))
    .groupBy(m.id)
    .orderBy(m.createdAt, m.id);
}

export async function changeMember(
  { tx, tables, schema }: KnowledgeContext,
  input: MemberCommand
) {
  const { memberships: m, grants: g } = tables;
  let membershipId: string;
  if (input.action === 'add_member') {
    const [target] = await tx.execute<{ provider: string | null }>(
      sql`select ${schema}.knowledge_invitee(${input.userId}::uuid) as provider`
    );
    if (!target?.provider) throw new KnowledgeError('not_found');
    const [member] = await tx.execute<{ id: string }>(sql`
      insert into ${m} ("authUserId","spaceId","githubProviderId")
      values (${input.userId},${input.spaceId},${target.provider}) returning id`);
    if (!member) throw new KnowledgeError('not_found');
    membershipId = member.id;
  } else {
    const match = and(
      eq(m.id, input.membershipId),
      eq(m.spaceId, input.spaceId),
      isNull(m.revokedAt)
    );
    if (input.action === 'revoke_member') {
      const [removed] = await tx
        .update(m)
        .set({ revokedAt: sql`now()` })
        .where(match)
        .returning({ membershipId: m.id });
      if (!removed) throw new KnowledgeError('not_found');
      return removed;
    }

    // Serialize grant changes with revocation. Never let a stale grant form restore a removed right.
    const [member] = await tx
      .select({ id: m.id })
      .from(m)
      .where(match)
      .for('update');
    if (!member) throw new KnowledgeError('not_found');
    membershipId = member.id;
    const previous = await tx
      .select({ action: g.action })
      .from(g)
      .where(eq(g.membershipId, membershipId));
    if (
      previous.length !== input.expected.length ||
      previous.some(({ action }) => !input.expected.includes(action))
    )
      throw new KnowledgeError('conflict');
    await tx.delete(g).where(eq(g.membershipId, membershipId));
  }
  if (input.actions.length) {
    await tx
      .insert(g)
      .values(input.actions.map((action) => ({ membershipId, action })));
  }
  return { membershipId, actions: input.actions };
}
