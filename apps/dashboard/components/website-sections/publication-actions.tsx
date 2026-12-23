'use client';

import type { ProjectStage } from '@bubbles/website-content/projects';
import type { Section } from '@bubbles/website-content/sections';

import { useEffect, useState } from 'react';

import { HelpTip } from '@bubbles/ui/components/text-hint';
import { ArrowLeft01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';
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

type Confirmation = 'withdraw' | 'publish' | 'leave';
type Version = {
  id: string;
  revision: number;
  publishedRevision: number | null;
};
type Props<T extends Version> = {
  section: Section | 'projects';
  record?: T;
  stage: ProjectStage;
  websiteHref: string;
  onChange: (record: T) => void;
  onBack: () => void;
  busy: boolean;
  setSaving: (busy: boolean) => void;
  title: string;
  validated?: object;
  issue?: string;
  changed: boolean;
};

export function PublicationActions<T extends Version>({
  section,
  record,
  stage,
  websiteHref,
  onChange,
  onBack,
  busy,
  setSaving,
  title,
  validated,
  issue,
  changed,
}: Props<T>) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirm, ask] = useState<Confirmation>();
  const home = section === 'texts';
  const withdrawLabel = home
    ? 'Standardtexte wiederherstellen'
    : 'Von Website nehmen';
  const visible = record?.publishedRevision != null;
  const local = stage === 'development';
  const backLabel = section === 'projects' ? 'Projekte' : 'Zurück';
  const saved = Boolean(record) && !changed;
  const current = visible && record?.publishedRevision === record?.revision;
  const canPublish = saved && !current && !issue && Boolean(validated);
  const status = changed
    ? 'Ungespeicherte Änderungen'
    : current
      ? 'Veröffentlicht'
      : !record
        ? home
          ? 'Die Website verwendet die Standardtexte.'
          : 'Neuer Entwurf'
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

  async function send(command: {
    action: 'create' | 'save' | 'withdraw' | 'publish' | 'refresh';
    id?: string;
    revision?: number;
    draft?: object;
  }) {
    if (busy) return;
    setSaving(true);
    setError('');
    try {
      const isSection = section !== 'projects' && command.action !== 'refresh';
      const response = await fetch(
        isSection ? '/api/website/sections' : '/api/website/projects',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(isSection ? { ...command, section } : command),
          redirect: 'error',
        }
      );
      const reply:
        | { record: T; refreshPending?: boolean }
        | { error: string }
        | { refreshed: true } = await response.json();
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
    if (!validated || !changed) return;
    void send(
      record
        ? {
            action: 'save',
            id: record.id,
            revision: record.revision,
            draft: validated,
          }
        : { action: 'create', draft: validated }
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
      ? withdrawLabel
      : 'Veröffentlichen';
  return (
    <>
      {visible && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            {local ? 'Auf der lokalen Website sichtbar' : 'Öffentlich sichtbar'}
            <HelpTip label="Veröffentlichung erklären">
              {home
                ? 'Beim Wiederherstellen siehst du die ursprünglichen Texte. Dein Entwurf bleibt gespeichert.'
                : 'Beim Zurückziehen verschwindet der Eintrag in beiden Sprachen. Du kannst den Entwurf später erneut veröffentlichen.'}
            </HelpTip>
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={busy || changed}
            onClick={() => ask('withdraw')}>
            {withdrawLabel}
          </Button>
        </div>
      )}
      <div
        className={cn(
          'sticky bottom-0 z-10 -mx-1 flex flex-col gap-1.5 rounded-t-lg bg-background/95 px-1 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_-15px_var(--color-foreground)] backdrop-blur-md',
          // Keep both bottom corners free for the draggable Next.js dev indicator.
          process.env.NODE_ENV === 'development' &&
            'max-sm:pb-16 sm:max-2xl:px-12'
        )}>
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
          {!home && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => (changed ? ask('leave') : onBack())}>
              <HugeiconsIcon icon={ArrowLeft01Icon} data-icon="inline-start" />
              {backLabel}
            </Button>
          )}
          <div
            role="status"
            className="col-span-3 row-start-1 min-w-0 px-1 text-sm leading-snug text-muted-foreground sm:col-span-1 sm:col-start-2">
            <span className="block font-medium text-foreground">{status}</span>
            {issue && (!current || changed) && <p>{issue}</p>}
          </div>
          {changed || !record ? (
            <Button
              className="col-start-3"
              type="button"
              disabled={busy || !changed || !validated}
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
              href={websiteHref}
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
                    ? home
                      ? 'Auf ' +
                        target +
                        ' stehen wieder die ursprünglichen Texte beider Sprachen. Dein Entwurf bleibt erhalten.'
                      : '„' +
                        title +
                        '“ verschwindet in beiden Sprachen von ' +
                        target +
                        '. Der Entwurf bleibt erhalten.'
                    : '„' +
                      title +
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
