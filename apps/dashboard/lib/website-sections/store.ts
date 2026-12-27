import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';
import type { tables, Transaction } from '@/lib/website-projects/database';
import type {
  ProjectLocale,
  ProjectStage,
} from '@bubbles/website-content/projects';
import type { Section } from '@bubbles/website-content/sections';

import { editor, ProjectError } from '@/lib/website-projects/database';

import {
  projectDraft,
  projectId,
  projectIssue,
} from '@bubbles/website-content/projects';
import {
  belongsTo,
  localizeCareer,
  localizeMascot,
  sectionDraft,
  sectionIssue,
  validMascotImage,
} from '@bubbles/website-content/sections';
import { sql } from 'drizzle-orm';

import type { SectionEdit } from './contract';
import { db } from '@/drizzle/db';
import { sectionRecord } from './contract';

type Area = ReturnType<typeof tables>;
const fields = sql`id,revision,draft,published_revision as "publishedRevision",
  (published->>'order')::integer as "publishedOrder",
  case when published is not null and published->>'kind' <> 'intro' then jsonb_build_object(
   'de',coalesce(published->>'name',published->>'companyName',published#>>'{copy,de,title}'),
   'en',coalesce(published->>'name',published->>'companyName',published#>>'{copy,en,title}')) end as "publishedLabel"`;
const conflict = () =>
  new ProjectError(
    'Dieser Eintrag wurde inzwischen geändert. Sichere deine Eingaben und lade die Seite neu.',
    409
  );

function readDraft(stage: ProjectStage, section: Section, value: unknown) {
  const draft = sectionDraft.parse(value);
  if (!belongsTo(section, draft))
    throw new ProjectError('Der Eintrag gehört in einen anderen Bereich.');
  if (
    draft.kind === 'mascot' &&
    draft.image &&
    !validMascotImage(
      draft.image,
      stage,
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    )
  )
    throw new ProjectError('Das Bild gehört nicht zu diesem Bereich.');
  return draft;
}

export function listSection(
  stage: ProjectStage,
  session: DashboardSession,
  section: Section
) {
  return db.transaction(async (tx) => {
    const area = await editor(tx, stage, session);
    const rows = await tx.execute(
      sql`select ${fields} from ${area[section]} order by (draft->>'order')::integer,id`
    );
    return Array.from(rows, (row) =>
      sectionRecord.parse({
        ...row,
        draft: readDraft(stage, section, row.draft),
      })
    );
  });
}

/** Lock the selected mascot while publishing a project. A concurrent rename
 * or withdrawal will then see the committed project before validating links. */
export async function publishedMascotOptions(
  tx: Transaction,
  area: Area,
  lockId?: string
) {
  const filter = lockId ? sql`and id=${lockId}` : sql``;
  const lock = lockId ? sql`for share` : sql``;
  const rows =
    await tx.execute(sql`select id,published->>'name' as name from ${area.mascots}
    where published is not null ${filter} order by (published->>'order')::integer,id ${lock}`);
  return Array.from(rows, (row) => ({
    id: projectId.parse(row.id),
    name: String(row.name),
  }));
}

async function protectLinks(
  tx: Transaction,
  area: Area,
  id: string,
  next?: string
) {
  const rows = await tx.execute(
    sql`select published from ${area.projects} where published->>'mascotId'=${id}`
  );
  for (const row of rows) {
    const project = projectDraft.parse(row.published);
    if (!next)
      throw new ProjectError(
        'Löse zuerst die Verknüpfung in „' +
          project.title +
          '“ und veröffentliche das Projekt erneut.',
        409
      );
    if (projectIssue(project, [{ id, name: next }]))
      throw new ProjectError(
        'Mit diesem Namen wird ein Text bei „' +
          project.title +
          '“ zu lang. Kürze zuerst den Projekttext.',
        409
      );
  }
}

export function changeSection(
  stage: ProjectStage,
  session: DashboardSession,
  action: SectionEdit
) {
  return db.transaction(async (tx) => {
    const area = await editor(tx, stage, session);
    const table = area[action.section];
    let query;
    if (action.action === 'create' || action.action === 'save') {
      const draft = readDraft(stage, action.section, action.draft);
      const data = JSON.stringify(draft);
      query =
        action.action === 'create'
          ? sql`insert into ${table}(draft) values(${data}::text::jsonb) on conflict do nothing returning ${fields}`
          : sql`update ${table} set revision=revision+1,draft=${data}::text::jsonb,updated_at=now()
          where id=${action.id} and revision=${action.revision} and draft->>'kind'=${draft.kind} returning ${fields}`;
    } else {
      const where = sql`id=${action.id} and revision=${action.revision}`;
      const [current] = await tx.execute(
        sql`select draft from ${table} where ${where} for update`
      );
      if (!current) throw conflict();
      if (action.action === 'publish') {
        const draft = readDraft(stage, action.section, current.draft);
        const issue = sectionIssue(draft);
        if (issue) throw new ProjectError(issue);
        if (draft.kind === 'mascot')
          await protectLinks(tx, area, action.id, draft.name);
        query = sql`update ${table} set published=draft,published_at=now(),published_revision=revision+1,
           revision=revision+1 where ${where} returning ${fields}`;
      } else {
        if (action.section === 'mascots')
          await protectLinks(tx, area, action.id);
        query = sql`update ${table} set published=null,published_at=null,published_revision=null,
          revision=revision+1 where ${where} and published is not null returning ${fields}`;
      }
    }
    const [row] = await tx.execute(query);
    if (!row) throw conflict();
    return sectionRecord.parse(row);
  });
}

export async function publicSections(
  tx: Transaction,
  area: Area,
  stage: ProjectStage,
  locale: ProjectLocale
) {
  async function published(section: Section) {
    const rows = await tx.execute(
      sql`select id,published from ${area[section]} where published is not null order by (published->>'order')::integer,id`
    );
    return Array.from(rows, (row) => {
      const draft = readDraft(stage, section, row.published);
      if (sectionIssue(draft))
        throw new ProjectError('Unvollständige Veröffentlichung.');
      return { id: projectId.parse(row.id), draft };
    });
  }
  const [mascotRows, careerRows, texts] = await Promise.all([
    published('mascots'),
    published('career'),
    published('texts'),
  ]);
  const mascots = mascotRows.flatMap(({ id, draft }) =>
    draft.kind === 'mascot' ? [localizeMascot(id, draft, locale)] : []
  );
  const career = careerRows.flatMap(({ id, draft }) =>
    draft.kind === 'organization' || draft.kind === 'milestone'
      ? [localizeCareer(id, draft, locale)]
      : []
  );
  const home = texts[0]?.draft;
  return {
    mascots,
    career,
    ...(home?.kind === 'intro' && { texts: home.copy[locale] }),
  };
}
