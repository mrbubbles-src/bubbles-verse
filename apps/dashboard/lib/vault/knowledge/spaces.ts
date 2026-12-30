import 'server-only';

import { and, eq, isNull, sql } from 'drizzle-orm';

import type { KnowledgeContext, KnowledgeSession } from './database';
import type { SpaceCommand } from './space-command';
import { canReparentCategory } from '../category-tree';
import { KnowledgeError, withKnowledge } from './database';
import { activeMembers, changeMember } from './members';

async function listCategories(
  { tx, tables }: KnowledgeContext,
  spaceId: string
) {
  const c = tables.categories;
  return tx
    .select({
      id: c.id,
      name: c.name,
      parentId: c.parentId,
      sortOrder: c.sortOrder,
    })
    .from(c)
    .where(eq(c.spaceId, spaceId))
    .orderBy(c.sortOrder, c.name, c.id);
}

async function changeCategory(
  context: KnowledgeContext,
  input: Extract<SpaceCommand, { action: 'create_category' | 'edit_category' }>
) {
  const {
    tx,
    tables: { categories: c },
  } = context;
  const { spaceId, name, parentId, sortOrder } = input;
  const id = input.action === 'edit_category' ? input.categoryId : null;
  if (parentId) {
    const choices = await listCategories(context, spaceId);
    const parent = choices.find((choice) => choice.id === parentId);
    if (
      !parent ||
      parent.id === id ||
      !canReparentCategory({
        nextParentDepth: parent.parentId ? 1 : 0,
        hasChildren: !!id && choices.some((choice) => choice.parentId === id),
      })
    )
      throw new KnowledgeError('invalid');
  }
  const fields = { name, parentId, sortOrder };
  const [category] = id
    ? await tx
        .update(c)
        .set(fields)
        .where(and(eq(c.id, id), eq(c.spaceId, spaceId)))
        .returning({ categoryId: c.id })
    : await tx.execute<{ categoryId: string }>(sql`
        insert into ${c} ("spaceId","parentId",name,"sortOrder")
        values (${spaceId},${parentId},${name},${sortOrder}) returning id as "categoryId"`);
  if (!category) throw new KnowledgeError('not_found');
  return category;
}

async function execute(context: KnowledgeContext, input: SpaceCommand) {
  const {
    tx,
    tables: { spaces: s },
  } = context;
  if (input.action === 'list') {
    return {
      spaces: await tx
        .select({ id: s.id, name: s.name })
        .from(s)
        .orderBy(s.name, s.id),
    };
  }
  if (input.action === 'create_space') {
    // Drizzle's insert builder names defaulted columns too. The manager
    // deliberately lacks INSERT privileges on generated IDs and timestamps.
    const [space] = await tx.execute<{ spaceId: string }>(
      sql`insert into ${s} (name) values (${input.name}) returning id as "spaceId"`
    );
    if (!space) throw new KnowledgeError('not_found');
    return space;
  }
  if (input.action === 'manage' && !input.spaceId) {
    return {
      spaces: await tx
        .select({ id: s.id, name: s.name, archivedAt: s.archivedAt })
        .from(s)
        .orderBy(s.name, s.id),
    };
  }
  const { spaceId } = input;
  if (!spaceId) throw new KnowledgeError('invalid');
  if (input.action === 'categories') {
    const [space] = await tx
      .select({ id: s.id })
      .from(s)
      .where(eq(s.id, spaceId));
    if (!space) throw new KnowledgeError('not_found');
    return { categories: await listCategories(context, spaceId) };
  }
  if (input.action === 'manage') {
    const [space] = await tx
      .select({ id: s.id, name: s.name, archivedAt: s.archivedAt })
      .from(s)
      .where(eq(s.id, spaceId));
    if (!space) throw new KnowledgeError('not_found');
    return {
      space,
      categories: await listCategories(context, spaceId),
      members: await activeMembers(context, spaceId),
    };
  }
  if (input.action === 'rename_space' || input.action === 'set_archived') {
    const change =
      input.action === 'rename_space'
        ? { name: input.name }
        : { archivedAt: input.archived ? sql`now()` : null };
    const [updated] = await tx
      .update(s)
      .set(change)
      .where(eq(s.id, spaceId))
      .returning({ spaceId: s.id });
    if (!updated) throw new KnowledgeError('not_found');
    return updated;
  }
  const [space] = await tx
    .select({ id: s.id })
    .from(s)
    .where(
      and(
        eq(s.id, spaceId),
        input.action === 'revoke_member' ? undefined : isNull(s.archivedAt)
      )
    )
    .for('update');
  if (!space) throw new KnowledgeError('not_found');
  if (input.action === 'create_category' || input.action === 'edit_category')
    return changeCategory(context, input);
  return changeMember(context, input);
}

export function runSpaceCommand(
  session: KnowledgeSession,
  input: SpaceCommand
) {
  const mode =
    input.action === 'list' || input.action === 'categories'
      ? 'read'
      : 'manage';
  return withKnowledge(session, mode, (context) => execute(context, input));
}
