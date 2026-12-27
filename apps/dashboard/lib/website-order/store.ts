import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';
import type { ProjectStage } from '@bubbles/website-content/projects';

import { editor, ProjectError } from '@/lib/website-projects/database';

import { sql } from 'drizzle-orm';

import type { WebsiteOrder } from './contract';
import { db } from '@/drizzle/db';
import { orderChange } from './contract';

type LiveRow = {
  id: string;
  revision: number;
  pin: number | null;
  rank: number;
};

function stale(): never {
  throw new ProjectError(
    'Die Liste wurde inzwischen geändert. Lade die Seite neu.',
    409
  );
}

/** Match a complete permutation of all publications. Only projects have pinned slots. */
export function planOrder(request: WebsiteOrder, live: LiveRow[]) {
  const remaining = new Map(live.map((row) => [row.id, row]));
  function group(items: WebsiteOrder['entries'], pinned: boolean) {
    return items.flatMap(({ id, revision }, index) => {
      const row = remaining.get(id);
      if (
        !row ||
        row.revision !== revision ||
        (request.section !== 'projects' && row.pin !== null)
      )
        stale();
      remaining.delete(id);
      const order = index + 1;
      const pin = pinned ? order : null;
      if (row.rank === order && row.pin === pin) return [];
      return [{ id, previous: row.pin, patch: { order, ...(pin && { pin }) } }];
    });
  }
  const changes = [
    ...(request.section === 'projects' ? group(request.pinned, true) : []),
    ...group(request.entries, false),
  ];
  if (remaining.size || !live.length) stale();
  return changes;
}

export function publishOrder(
  stage: ProjectStage,
  session: DashboardSession,
  request: WebsiteOrder
) {
  return db.transaction(async (tx) => {
    const area = await editor(tx, stage, session);
    const table = area[request.section];
    // Lock in ID order, including existing drafts that could be published during the swap.
    const rows = await tx.execute<LiveRow & { live: boolean }>(
      sql`select id,revision,published is not null as live,
         (published->>'pin')::int as pin, (published->>'order')::int as rank
         from ${table} order by id for update`
    );
    const changes = planOrder(
      request,
      rows.filter((row) => row.live)
    );
    if (!changes.length) return [];

    // The unique pin index is immediate. Free only moving slots inside this transaction.
    const moved = changes.filter(
      (change) =>
        change.previous !== null && change.previous !== change.patch.pin
    );
    if (moved.length) {
      const ids = sql.join(
        moved.map(({ id }) => sql`${id}`),
        sql`,`
      );
      await tx.execute(
        sql`update ${table} set published=published-'pin' where id in (${ids})`
      );
    }

    // Patch the two snapshots independently. Keep any outstanding draft placement change.
    const result = await tx.execute(sql`
      update ${table} as entry set
        published=entry.published || move.patch, published_at=now(),
        draft=case when (entry.draft->>'pin')::int is not distinct from move.previous
          then (case when move.previous is null then entry.draft else entry.draft - 'pin' end) || move.patch
          else entry.draft end,
        published_revision=case when entry.published_revision=entry.revision
          then entry.revision+1 else entry.published_revision end,
        revision=entry.revision+1, updated_at=now()
      from jsonb_to_recordset(${JSON.stringify(changes)}::text::jsonb)
        as move(id text, previous integer, patch jsonb)
      where entry.id=move.id and entry.published is not null
      returning entry.id, entry.revision, entry.published_revision as "publishedRevision",
        (entry.published->>'order')::int as "publishedOrder", (entry.published->>'pin')::int as "publishedPin",
        (entry.draft->>'order')::int as "draftOrder", (entry.draft->>'pin')::int as "draftPin"
    `);
    if (result.length !== changes.length) stale();
    return Array.from(result, (row) => orderChange.parse(row));
  });
}
