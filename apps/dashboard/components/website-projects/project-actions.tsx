import type {
  MutationResult,
  ProjectEdit,
} from '@/lib/website-projects/contract';
import type { ProjectDraft } from '@bubbles/website-content/projects';

import { useEffect, useState } from 'react';

import { ArrowLeft01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import { projectDraft, projectIssue } from '@bubbles/website-content/projects';

import type { EditingProject } from './workspace';

type Props = {
  workspace: EditingProject;
  draft: ProjectDraft;
  initial: ProjectDraft;
  busy: boolean;
  setSaving: (saving: boolean) => void;
};

type Confirmation = 'withdraw' | 'publish' | 'leave';

function saveHint(draft: ProjectDraft) {
  if (!draft.title.trim()) return 'Gib deinem Projekt einen Namen.';
  if (!Number.isInteger(draft.order) || draft.order < 1 || draft.order > 9999)
    return 'Wähle eine Reihenfolge zwischen 1 und 9999.';
  return 'Prüfe deine Links und die Länge der Eingaben.';
}

export function ProjectActions({
  workspace,
  draft,
  initial,
  busy,
  setSaving,
}: Props) {
  const { record, rows, onChange, stage, onBack } = workspace;
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirm, ask] = useState<Confirmation>();
  const parsed = projectDraft.safeParse(draft);
  const baseline = record?.draft ?? initial;
  // A freshly added optional field may have a different insertion order than a
  // validated database record. Compare values in the schema's stable field order.
  const changed = parsed.success
    ? JSON.stringify(parsed.data) !==
      JSON.stringify(projectDraft.safeParse(baseline).data)
    : JSON.stringify(draft) !== JSON.stringify(baseline);
  const visible = record?.publishedRevision != null;
  const local = stage === 'development';
  const occupied =
    draft.pin &&
    rows.some(
      (item) => item.id !== record?.id && item.publishedPin === draft.pin
    );
  const issue = !parsed.success
    ? saveHint(draft)
    : occupied
      ? 'Dieser Platz ist belegt. Wähle eine andere Platzierung.'
      : projectIssue(parsed.data);
  const saved = Boolean(record) && !changed;
  const current = visible && record?.publishedRevision === record?.revision;
  const canPublish = saved && !current && !issue;
  const status = changed
    ? 'Ungespeicherte Änderungen'
    : current
      ? 'Veröffentlicht'
      : !record
        ? 'Neuer Entwurf'
        : visible
          ? 'Entwurf gespeichert. Die bisherige Fassung ist weiter sichtbar.'
          : 'Entwurf gespeichert';
  const target = local ? 'deiner lokalen Website' : 'der öffentlichen Website';

  useEffect(() => {
    if (!changed && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy, changed]);

  async function send(command: ProjectEdit | { action: 'refresh' }) {
    if (busy) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/website/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(command),
        redirect: 'error',
      });
      const reply: MutationResult | { refreshed: true } = await response.json();
      if ('error' in reply) {
        setError(reply.error);
        return;
      }
      if (!response.ok) throw new Error('Request failed');
      if ('refreshed' in reply) {
        setPending(false);
        return;
      }
      if (command.action === 'publish' || command.action === 'withdraw')
        setPending(Boolean(reply.refreshPending));
      onChange(reply.record);
    } catch {
      setError(
        'Keine Bestätigung vom Dashboard. Sichere deine Eingaben und prüfe den Stand vor einem neuen Versuch.'
      );
    } finally {
      setSaving(false);
    }
  }
  function save() {
    if (!parsed.success || !changed) return;
    void send(
      record
        ? {
            action: 'save',
            id: record.id,
            revision: record.revision,
            draft: parsed.data,
          }
        : { action: 'create', draft: parsed.data }
    );
  }
  function proceed() {
    ask(undefined);
    if (confirm === 'leave') {
      onBack();
      return;
    }
    if (!confirm || !record || changed || busy) return;
    if (confirm === 'publish' && !canPublish) return;
    void send({ action: confirm, id: record.id, revision: record.revision });
  }
  const leave = confirm === 'leave';
  const withdrawing = confirm === 'withdraw';
  const action = leave
    ? 'Änderungen verwerfen'
    : withdrawing
      ? 'Von Website nehmen'
      : 'Veröffentlichen';
  return (
    <>
      {visible && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            {local ? 'Auf der lokalen Website sichtbar' : 'Öffentlich sichtbar'}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={busy || changed}
            onClick={() => ask('withdraw')}>
            Von Website nehmen
          </Button>
        </div>
      )}
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-1.5 rounded-t-lg bg-background/95 px-1 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_-15px_var(--color-foreground)] backdrop-blur-md">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {pending && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 text-sm">
            <span>
              Gespeichert. Die Website konnte noch nicht aktualisiert werden.
            </span>
            <Button
              variant="outline"
              type="button"
              disabled={busy}
              onClick={() => void send({ action: 'refresh' })}>
              Website aktualisieren
            </Button>
          </div>
        )}
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-1 gap-y-1 sm:gap-x-4">
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => (changed ? ask('leave') : onBack())}>
            <HugeiconsIcon icon={ArrowLeft01Icon} data-icon="inline-start" />
            Projekte
          </Button>
          <div
            role="status"
            className="col-span-3 row-start-1 min-w-0 px-1 text-sm leading-snug text-muted-foreground sm:col-span-1 sm:col-start-2">
            {status}
            {issue && (!current || changed) && <p>{issue}</p>}
          </div>
          {changed || !record ? (
            <Button
              className="col-start-3"
              type="button"
              disabled={busy || !changed || !parsed.success}
              onClick={save}>
              Entwurf speichern
            </Button>
          ) : !current ? (
            <Button
              type="button"
              className="col-start-3"
              disabled={busy || !canPublish}
              onClick={() => ask('publish')}>
              Veröffentlichen
            </Button>
          ) : (
            <a
              className="col-start-3 rounded-sm px-2 py-2 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              href={workspace.website + '/de#projekte'}
              target="_blank"
              rel="noopener noreferrer">
              Website ansehen
            </a>
          )}
        </div>
        <AlertDialog
          open={Boolean(confirm)}
          onOpenChange={(open) => {
            if (!open) ask(undefined);
          }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{action}?</AlertDialogTitle>
              <AlertDialogDescription className="wrap-anywhere">
                {leave
                  ? 'Deine ungespeicherten Eingaben gehen verloren.'
                  : withdrawing
                    ? '„' +
                      draft.title +
                      '“ verschwindet in beiden Sprachen von ' +
                      target +
                      '. Der Entwurf bleibt erhalten.'
                    : '„' +
                      draft.title +
                      '“ erscheint auf ' +
                      target +
                      ' auf Deutsch und Englisch.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction onClick={proceed}>{action}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  );
}
