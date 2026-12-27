import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';
import type {
  ProjectLocale,
  ProjectStage,
} from '@bubbles/website-content/projects';

import {
  publicSections,
  publishedMascotOptions,
} from '@/lib/website-sections/store';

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
import { editor, ProjectError, reader } from './database';

export { ProjectError };

const fields = sql`id,revision,draft,published_revision as "publishedRevision",
  (published->>'order')::integer as "publishedOrder",
  case when published is not null then jsonb_build_object('de', published->>'title', 'en', published->>'title') end as "publishedLabel",(published->>'pin')::int as "publishedPin"`;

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
    const area = await editor(tx, stage, session);
    const table = area.projects;
    const [rows, mascots] = await Promise.all([
      tx.execute(
        sql`select ${fields} from ${table} order by (draft->>'order')::integer,id`
      ),
      publishedMascotOptions(tx, area),
    ]);
    const records = Array.from(rows, (row) =>
      projectRecord.parse({ ...row, draft: parseDraft(stage, row.draft) })
    );
    return { records, mascots };
  });
}

export function changeProject(
  stage: ProjectStage,
  session: DashboardSession,
  action: ProjectEdit
) {
  return db
    .transaction(async (tx) => {
      const area = await editor(tx, stage, session);
      const table = area.projects;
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
          const saved = parseDraft(stage, current.draft);
          const options = saved.mascotId
            ? await publishedMascotOptions(tx, area, saved.mascotId)
            : [];
          const issue = projectIssue(saved, options);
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

/** One read-only snapshot keeps project links and the matching stories in sync. */
export function publishedWebsite(stage: ProjectStage, locale: ProjectLocale) {
  return db.transaction(
    async (tx) => {
      const area = await reader(tx, stage);
      // Queue independent reads on this transaction's connection before validating links.
      const [sections, rows] = await Promise.all([
        publicSections(tx, area, stage, locale),
        tx.execute(
          sql`select id,published from ${area.projects} where published is not null order by (published->>'order')::integer,id`
        ),
      ]);
      const projects = Array.from(rows, (row) => {
        const draft = parseDraft(stage, row.published);
        if (projectIssue(draft, sections.mascots))
          throw new ProjectError('Veröffentlichte Daten sind unvollständig.');
        return localizeProject(projectId.parse(row.id), draft, locale);
      });
      return { projects, ...sections };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' }
  );
}
