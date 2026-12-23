'use client';

import type {
  ProjectDraft,
  ProjectLocale,
} from '@bubbles/website-content/projects';

import { projectDraft, projectIssue } from '@bubbles/website-content/projects';

import type { EditingProject } from './workspace';
import { PublicationActions } from '@/components/website-sections/publication-actions';
import { useCopy } from '@/i18n/client';

type Props = {
  workspace: EditingProject;
  language: ProjectLocale;
  draft: ProjectDraft;
  initial: ProjectDraft;
  busy: boolean;
  setSaving: (saving: boolean) => void;
};

function saveHint(draft: ProjectDraft) {
  if (!draft.title.trim()) return 'Gib deinem Projekt einen Namen.';
  if (!Number.isInteger(draft.order) || draft.order < 1 || draft.order > 9999)
    return 'Wähle eine Reihenfolge zwischen 1 und 9999.';
  return 'Prüfe deine Links und die Länge der Eingaben.';
}

export function ProjectActions({
  workspace,
  language,
  draft,
  initial,
  busy,
  setSaving,
}: Props) {
  const { t } = useCopy();

  const { record, rows, onChange, stage, onBack } = workspace;
  const parsed = projectDraft.safeParse(draft);
  const baseline = record?.draft ?? initial;
  // A freshly added optional field may have a different insertion order than a
  // validated database record. Compare values in the schema's stable field order.
  const changed = parsed.success
    ? JSON.stringify(parsed.data) !==
      JSON.stringify(projectDraft.safeParse(baseline).data)
    : JSON.stringify(draft) !== JSON.stringify(baseline);
  const occupied =
    draft.pin &&
    rows.some(
      (item) => item.id !== record?.id && item.publishedPin === draft.pin
    );
  const issue = !parsed.success
    ? saveHint(draft)
    : occupied
      ? t('Dieser Platz ist belegt. Wähle eine andere Platzierung.')
      : projectIssue(parsed.data, workspace.mascots);
  return (
    <PublicationActions
      section="projects"
      record={record}
      stage={stage}
      onChange={onChange}
      onBack={onBack}
      title={draft.title}
      changed={changed}
      validated={parsed.data}
      issue={issue}
      busy={busy}
      setSaving={setSaving}
      websiteHref={workspace.website + '/' + language + '#projekte'}
    />
  );
}
