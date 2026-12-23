import 'server-only';

import type { db } from '@/drizzle/db';
import type { DashboardSession } from '@/lib/auth/session';
import type { ProjectStage } from '@bubbles/website-content/projects';

import { sql } from 'drizzle-orm';

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class ProjectError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 409 = 400
  ) {
    super(message);
  }
}

export function tables(stage: ProjectStage) {
  if (stage === 'development')
    return {
      projects: sql`website_dev.projects`,
      career: sql`website_dev.career`,
      mascots: sql`website_dev.mascots`,
      texts: sql`website_dev.texts`,
    };
  if (stage === 'production')
    return {
      projects: sql`website_prod.projects`,
      career: sql`website_prod.career`,
      mascots: sql`website_prod.mascots`,
      texts: sql`website_prod.texts`,
    };
  throw new ProjectError('Umgebung fehlt.', 403);
}

/** Transactions never inherit a role across pooled connections. The schema and role
 * are fixed SQL literals. Request bodies cannot choose a database or environment. */
export async function editor(
  tx: Transaction,
  stage: ProjectStage,
  session: DashboardSession
) {
  const access = session.accessEntry;
  if (!access.dashboardAccess || access.userRole !== 'owner')
    throw new ProjectError('Zugriff verweigert.', 403);
  const [owner] = await tx.execute(sql`
 select 1 from private.dashboard_github_bindings b
 join private.dashboard_github_allowlist a using(github_username,email)
 where b.auth_user_id=${session.user.id}::uuid and a.dashboard_access and a.user_role='owner'
 for share of a,b`);
  if (!owner) throw new ProjectError('Zugriff verweigert.', 403);
  if (stage === 'development') {
    await tx.execute(sql`set local role bv_site_dev_writer`);
    return tables(stage);
  }
  if (stage !== 'production') throw new ProjectError('Umgebung fehlt.', 403);
  await tx.execute(sql`set local role bv_site_prod_writer`);
  return tables(stage);
}

export async function reader(tx: Transaction, stage: ProjectStage) {
  const area = tables(stage);
  if (stage === 'development')
    await tx.execute(sql`set local role bv_site_dev_reader`);
  else await tx.execute(sql`set local role bv_site_prod_reader`);
  return area;
}
