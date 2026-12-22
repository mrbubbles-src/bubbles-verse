import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';
import type {
  ProjectLocale,
  ProjectStage,
} from '@bubbles/website-content/projects';

import {
  localizeProject,
  projectDraft,
  projectId,
  projectIssue,
  validProjectImage,
} from '@bubbles/website-content/projects';
import { sql } from 'drizzle-orm';

import type { ProjectEdit } from './contract';
import { db } from '@/drizzle/db';
import { projectRecord } from './contract';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class ProjectError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 409 = 400
  ) {
    super(message);
  }
}

const fields = sql`id,revision,draft,published_revision as "publishedRevision",(published->>'pin')::int as "publishedPin"`;

/** Transactions never inherit a role across pooled connections. The schema and role
 * are fixed SQL literals. Request bodies cannot choose a database or environment. */
async function editor(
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
    return sql`website_dev.projects`;
  }
  if (stage !== 'production') throw new ProjectError('Umgebung fehlt.', 403);
  await tx.execute(sql`set local role bv_site_prod_writer`);
  return sql`website_prod.projects`;
}

function parseDraft(stage: ProjectStage, raw: unknown) {
  const draft = projectDraft.parse(raw);
  if (
    draft.image &&
    !validProjectImage(
      draft.image,
      stage,
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    )
  )
    throw new ProjectError('Das Bild gehört nicht zu diesem Projektbereich.');
  return draft;
}

export function listProjects(stage: ProjectStage, session: DashboardSession) {
  return db.transaction(async (tx) => {
    const table = await editor(tx, stage, session);
    const rows = await tx.execute(
      sql`select ${fields} from ${table} order by (draft->>'order')::integer,id`
    );
    return Array.from(rows, (row) =>
      projectRecord.parse({ ...row, draft: parseDraft(stage, row.draft) })
    );
  });
}

export function changeProject(
  stage: ProjectStage,
  session: DashboardSession,
  action: ProjectEdit
) {
  return db
    .transaction(async (tx) => {
      const table = await editor(tx, stage, session);
      let query;
      if (action.action === 'create' || action.action === 'save') {
        // Bind as text first. postgres.js would otherwise JSON-encode the string twice.
        const draft = JSON.stringify(parseDraft(stage, action.draft));
        query =
          action.action === 'create'
            ? sql`insert into ${table}(draft) values(${draft}::text::jsonb) returning ${fields}`
            : sql`update ${table} set revision=revision+1, draft=${draft}::text::jsonb,updated_at=now()
         where id=${action.id} and revision=${action.revision} returning ${fields}`;
      } else {
        const where = sql`id=${action.id} and revision=${action.revision}`;
        if (action.action === 'publish') {
          const [current] = await tx.execute(
            sql`select draft from ${table} where ${where} for update`
          );
          if (!current) throw conflict();
          const issue = projectIssue(parseDraft(stage, current.draft));
          if (issue) throw new ProjectError(issue);
          query = sql`update ${table} set published=draft,published_at=now(),published_revision=revision+1,revision=revision+1
        where ${where} returning ${fields}`;
        } else {
          query = sql`update ${table} set published=null,published_at=null,published_revision=null,revision=revision+1
       where ${where} and published is not null returning ${fields}`;
        }
      }
      const [record] = await tx.execute(query);
      if (!record) throw conflict();
      return projectRecord.parse(record);
    })
    .catch((error: unknown) => {
      const e = error as { code?: string; cause?: { code?: string } };
      if ((e?.cause?.code ?? e?.code) === '23505')
        throw new ProjectError(
          'Dieser Platz ist schon belegt. Löse zuerst das andere Projekt und veröffentliche die Änderung.',
          409
        );
      throw error;
    });
}

function conflict() {
  return new ProjectError(
    'Das Projekt hat sich inzwischen geändert. Sichere deine Eingaben und lade die Seite neu.',
    409
  );
}

/** The database reader cannot query the draft column, even by accident. */
export function publishedProjects(stage: ProjectStage, locale: ProjectLocale) {
  return db.transaction(async (tx) => {
    if (stage === 'development')
      await tx.execute(sql`set local role bv_site_dev_reader`);
    else if (stage === 'production')
      await tx.execute(sql`set local role bv_site_prod_reader`);
    else throw new ProjectError('Umgebung fehlt.', 403);
    const table =
      stage === 'development'
        ? sql`website_dev.projects`
        : sql`website_prod.projects`;
    const rows = await tx.execute(
      sql`select id,published from ${table} where published is not null order by (published->>'order')::integer,id`
    );
    return Array.from(rows, (row) => {
      const draft = parseDraft(stage, row.published);
      if (projectIssue(draft))
        throw new ProjectError('Veröffentlichte Daten sind unvollständig.');
      return localizeProject(projectId.parse(row.id), draft, locale);
    });
  });
}
