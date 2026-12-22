'use client';

import type {
  ChatGPTProfile,
  ProjectLanguage,
  ProjectModel,
  ProjectTextReply,
  ProjectTextRequest,
  ProjectTextSource,
} from '@/lib/project-texts/contract';
import type {
  ProjectCopy,
  ProjectCopyField,
} from '@bubbles/website-content/project-copy';

import { useRef, useState } from 'react';

import { HugeiconsIcon, SparklesIcon } from '@bubbles/ui/lib/hugeicons';
import { Button, buttonVariants } from '@bubbles/ui/shadcn/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@bubbles/ui/shadcn/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { LocalSignIn } from './local-sign-in';
import { Variants } from './variants';

type Props = {
  source: ProjectTextSource;
  language: ProjectLanguage;
  draft: ProjectCopy;
  title: string;
  notes: string;
  update: (field: ProjectCopyField, value: string) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

const messages = {
  access: 'Dieser Zugang ist hier nicht verfügbar. Bitte lade die Seite neu.',
  limit:
    'Das Kontingent oder das Anfragelimit ist erreicht. Es wird nicht automatisch erneut angefragt.',
  connection:
    'Die Verbindung ist abgelaufen oder nicht freigegeben. Bitte prüfe deinen Zugang.',
  input: 'Bitte prüfe Projektname, Notizen und Sprache.',
  model: 'Dieses Modell ist nicht mehr verfügbar. Bitte lade die Auswahl neu.',
  result:
    'Die Antwort war unvollständig oder zu lang. Deine Texte sind unverändert.',
  request:
    'Die Anfrage konnte nicht abgeschlossen werden. Bitte prüfe die Verbindung.',
};

function UsageLink({ primary = false }: { primary?: boolean }) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      href="https://chatgpt.com/settings/usage"
      className={
        primary
          ? buttonVariants({ size: 'sm' })
          : 'font-medium text-primary underline underline-offset-4'
      }>
      Nutzung verwalten
    </a>
  );
}

/** Nothing is fetched until the owner opens this panel. Drafts never leave the browser. */
export function ProjectSuggestions({
  source,
  language,
  title,
  notes,
  draft,
  update,
  busy,
  setBusy,
}: Props) {
  const [open, show] = useState(false);
  const [profile, setProfile] = useState<ChatGPTProfile>();
  const [profiles, setProfiles] = useState<ChatGPTProfile[]>([]);
  const [authUrl, setAuthUrl] = useState('');
  const [models, setModels] = useState<ProjectModel[] | null>(null);
  const [model, choose] = useState('');
  const [welcome, greet] = useState(false);
  const [notice, setNotice] = useState('');
  const [manageUsage, offerUsage] = useState(false);
  const [results, save] = useState<
    Partial<
      Record<
        ProjectLanguage,
        {
          key: string;
          variants: ProjectCopy[];
          selected: number;
        }
      >
    >
  >({});
  const result = results[language];
  const inFlight = useRef(false);
  const local = process.env.NODE_ENV !== 'production' && source === 'chatgpt';
  const key = JSON.stringify([language, title, notes, model, profile?.id]);

  async function send(input: ProjectTextRequest, tab?: Window | null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice('');
    offerUsage(false);
    let authorized = false;
    try {
      const response = await fetch('/api/project-texts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        cache: 'no-store',
        redirect: 'error',
      });
      const reply: ProjectTextReply = await response.json();
      switch (reply.kind) {
        case 'ready':
          if (profile?.id !== reply.profile?.id) save({});
          setProfile(reply.profile);
          setModels(reply.models);
          setAuthUrl('');
          choose(
            reply.models.find((m) => m.id === model)?.id ??
              reply.models[0]?.id ??
              ''
          );
          if (reply.welcome) greet(true);
          if (reply.catalogUnavailable)
            setNotice(
              'Modelle sind gerade nicht erreichbar. Du kannst die Verbindung trotzdem trennen.'
            );
          else if (!reply.models.length)
            setNotice('Für dieses Konto ist gerade kein Modell verfügbar.');
          break;
        case 'authorization':
          if (new URL(reply.url).origin !== 'https://auth.openai.com')
            throw new Error('Invalid sign-in URL');
          setAuthUrl(reply.url);
          if (tab && !tab.closed) tab.location.replace(reply.url);
          authorized = true;
          break;
        case 'disconnected':
          setProfile(undefined);
          setProfiles(reply.profiles);
          setModels(null);
          choose('');
          save({});
          if (input.action === 'disconnect') {
            setAuthUrl('');
            setNotice(
              reply.revocationPending
                ? 'Lokal getrennt. Bitte prüfe den Widerruf in den ChatGPT-Einstellungen.'
                : profile
                  ? 'Die Verbindung wurde getrennt.'
                  : 'Anmeldung abgebrochen.'
            );
            offerUsage(!!reply.revocationPending);
          } else if (authUrl && reply.pending) {
            setNotice(
              'Die Anmeldung ist noch nicht bestätigt. Bitte schließe sie im anderen Tab ab.'
            );
          } else if (authUrl) {
            setAuthUrl('');
            setNotice(
              'Die Anmeldung wurde abgebrochen oder ist abgelaufen. Du kannst sie erneut starten.'
            );
          }
          break;
        case 'suggestions':
          save((previous) => ({
            ...previous,
            [language]: { key, variants: reply.variants, selected: 0 },
          }));
          break;
        case 'error':
          setNotice(messages[reply.error]);
          offerUsage(reply.error === 'limit');
          if (reply.error === 'connection' && local) {
            setModels(null);
            setAuthUrl('');
            choose('');
            save({});
          }
          break;
        default:
          setNotice(messages.request);
      }
    } catch {
      setNotice(messages.request);
    } finally {
      if (tab && !authorized) tab.close();
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => {
          show(true);
          void send({ source, action: 'status' });
        }}>
        <HugeiconsIcon icon={SparklesIcon} data-icon="inline-start" />
        KI-Vorschläge einblenden
      </Button>
    );

  return (
    <section aria-label="KI-Vorschläge" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <HugeiconsIcon icon={SparklesIcon} className="size-5 text-primary" />
          Vorschläge
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => show(false)}>
          Ausblenden
        </Button>
      </div>
      {local && !models && (
        <LocalSignIn
          busy={busy}
          profiles={profiles}
          url={authUrl}
          send={send}
        />
      )}
      {models && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <strong>{local ? 'Dein ChatGPT-Plan' : 'Dein API-Guthaben'}</strong>
            {local && <UsageLink />}
          </div>
          {local && profile && (
            <p className="text-sm wrap-anywhere">{profile.label}</p>
          )}
          <p className="text-sm text-muted-foreground">
            Nur Projektname, Stichpunkte, Zielsprache und Textvorgaben gehen an
            OpenAI.{' '}
            {local
              ? 'Das verbraucht dein ChatGPT-Kontingent.'
              : 'Die API kann nach Verbrauch der Gutschrift kostenpflichtig sein.'}
          </p>
          <Select
            items={models.map((item) => ({
              label: item.label,
              value: item.id,
            }))}
            value={model || null}
            disabled={busy || !models.length}
            onValueChange={(value) => choose(value ?? '')}>
            <SelectTrigger aria-label="Modell" className="w-full min-w-0">
              <SelectValue placeholder="Modell wählen" />
            </SelectTrigger>
            <SelectContent>
              {models.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={
                busy ||
                !title.trim() ||
                !notes.trim() ||
                !model ||
                (local && !profile)
              }
              onClick={() =>
                send({
                  source,
                  action: 'suggest',
                  model,
                  ...(local && { profileId: profile?.id }),
                  title,
                  notes,
                  language,
                })
              }>
              Vorschläge erstellen
            </Button>
            {local && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  send({
                    source: 'chatgpt',
                    action: 'disconnect',
                    profileId: profile?.id,
                  })
                }>
                Verbindung trennen
              </Button>
            )}
          </div>
        </div>
      )}
      <div role="status" className="space-y-2 text-sm text-muted-foreground">
        {busy ? 'Einen Moment …' : notice}
        {!busy && local && manageUsage && (
          <div>
            <UsageLink primary />
          </div>
        )}
        {!busy && notice && !authUrl && (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => send({ source, action: 'status' })}>
              Status aktualisieren
            </Button>
          </div>
        )}
      </div>
      {result?.key === key && (
        <Variants
          key={JSON.stringify(result.variants)}
          variants={result.variants}
          index={result.selected}
          select={(selected) =>
            save((previous) => ({
              ...previous,
              [language]: { ...result, selected },
            }))
          }
          draft={draft}
          update={update}
        />
      )}
      {local && (
        <Dialog open={welcome} onOpenChange={greet}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Dein ChatGPT-Plan ist verbunden</DialogTitle>
              <DialogDescription>
                Wenn du hier Texte vorschlagen lässt, verwendest du das
                Kontingent oder freigegebene Guthaben deines ChatGPT-Kontos. Du
                kannst dein Limit in ChatGPT ändern.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <UsageLink />
              <Button type="button" onClick={() => greet(false)}>
                Verstanden
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
