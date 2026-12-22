'use client';

import type {
  ChatGPTProfile,
  ProjectLanguage,
  ProjectModel,
  ProjectTextReply,
  ProjectTextRequest,
  ProjectTextSource,
  ProjectTranslation,
} from '@/lib/project-texts/contract';
import type { ModelSelection } from '@bubbles/ai-ui/options';
import type { UsageReceipt } from '@bubbles/ai/usage';
import type { ProjectCopyField } from '@bubbles/website-content/project-copy';

import { useRef, useState } from 'react';

import {
  ChatGPTUsageLink,
  ChatGPTWelcome,
  LocalChatGPTSignIn,
} from '@bubbles/ai-ui/chatgpt';
import { ModelPicker } from '@bubbles/ai-ui/model-picker';
import { HugeiconsIcon, SparklesIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

import { LastRequest } from '@/components/ai-usage/last-request';
import { Variants } from './variants';

type Props = {
  sources: readonly ProjectTextSource[];
  language: ProjectLanguage;
  copies: ProjectTranslation;
  applyBoth: (choice: ProjectTranslation) => void;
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
  input: 'Bitte prüfe den Projektnamen und die Stichpunkte.',
  model:
    'Modell oder Denkstufe nicht verfügbar. Bitte aktualisiere die Auswahl.',
  result:
    'Die Antwort war unvollständig oder zu lang. Deine Texte sind unverändert.',
  request:
    'Die Anfrage konnte nicht abgeschlossen werden. Bitte prüfe die Verbindung.',
};

function initialSelection(model?: ProjectModel): ModelSelection {
  const effort = model?.efforts?.includes('low') ? 'low' : undefined;
  return { model: model?.id ?? '', effort };
}

/** Nothing is fetched until the owner opens this panel. Drafts never leave the browser. */
export function ProjectSuggestions({
  sources,
  language,
  title,
  notes,
  copies,
  applyBoth,
  update,
  busy,
  setBusy,
}: Props) {
  const [source, selectSource] = useState<ProjectTextSource>(sources[0]!);
  const [open, show] = useState(false);
  const [profile, setProfile] = useState<ChatGPTProfile>();
  const [profiles, setProfiles] = useState<ChatGPTProfile[]>([]);
  const [authUrl, setAuthUrl] = useState('');
  const [models, setModels] = useState<ProjectModel[] | null>(null);
  const [selection, choose] = useState<ModelSelection>({ model: '' });
  const { model, effort } = selection;
  const [welcome, greet] = useState(false);
  const [receipt, setReceipt] = useState<UsageReceipt>();
  const [notice, setNotice] = useState('');
  const [manageUsage, offerUsage] = useState(false);
  const [result, save] = useState<{
    key: string;
    variants: ProjectTranslation[];
    selected: number;
  }>();
  const inFlight = useRef(false);
  const local = process.env.NODE_ENV !== 'production' && source === 'chatgpt';
  const key = JSON.stringify([
    source,
    title,
    notes,
    model,
    effort,
    profile?.id,
  ]);

  function changeSource(next: ProjectTextSource) {
    if (busy || inFlight.current || authUrl || next === source) return;
    selectSource(next);
    setModels(null);
    setProfile(undefined);
    setProfiles([]);
    choose({ model: '' });
    setReceipt(undefined);
    save(undefined);
    greet(false);
    void send({ source: next, action: 'status' });
  }

  async function send(input: ProjectTextRequest, tab?: Window | null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice('');
    if (input.action === 'suggest' || input.action === 'disconnect')
      setReceipt(undefined);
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
          if (profile?.id !== reply.profile?.id) save(undefined);
          setProfile(reply.profile);
          setModels(reply.models);
          setAuthUrl('');
          choose((previous) => {
            const match = reply.models.find(
              (item) => item.id === previous.model
            );
            if (
              match &&
              (!previous.effort || match.efforts?.includes(previous.effort))
            )
              return previous;
            // Short copy can use a small model. Respect the owner's API order in production.
            const preferred =
              input.source === 'chatgpt'
                ? reply.models.find((item) => item.id === 'gpt-6-luna')
                : undefined;
            return initialSelection(match ?? preferred ?? reply.models[0]);
          });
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
          choose({ model: '' });
          save(undefined);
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
          setReceipt(reply.usage);
          save({ key, variants: reply.variants, selected: 0 });
          break;
        case 'error':
          if (reply.usage) setReceipt(reply.usage);
          setNotice(messages[reply.error]);
          offerUsage(reply.error === 'limit');
          if (reply.error === 'connection' && input.source === 'chatgpt') {
            setModels(null);
            setAuthUrl('');
            choose({ model: '' });
            save(undefined);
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
      {sources.length > 1 && (
        <div
          role="group"
          aria-label="Abrechnung"
          className="flex flex-wrap gap-1 self-start">
          {sources.map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={source === value ? 'secondary' : 'ghost'}
              disabled={busy || !!authUrl}
              aria-pressed={source === value}
              onClick={() => changeSource(value)}>
              {value === 'api' ? 'API-Guthaben' : 'ChatGPT-Abo'}
            </Button>
          ))}
        </div>
      )}
      {local && !models && (
        <LocalChatGPTSignIn
          busy={busy}
          profiles={profiles}
          url={authUrl}
          onConnect={(profileId, tab) =>
            void send({ source: 'chatgpt', action: 'connect', profileId }, tab)
          }
          onCheck={() => void send({ source: 'chatgpt', action: 'status' })}
          onCancel={() =>
            void send({ source: 'chatgpt', action: 'disconnect' })
          }
        />
      )}
      {models && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            {sources.length === 1 && (
              <strong>
                {local ? 'Dein ChatGPT-Plan' : 'Dein API-Guthaben'}
              </strong>
            )}
            {local && <ChatGPTUsageLink />}
          </div>
          {local && profile && (
            <p className="text-sm wrap-anywhere">{profile.label}</p>
          )}
          <p className="text-sm text-muted-foreground">
            Eine Anfrage liefert beide Sprachen. OpenAI erhält nur den
            Projektnamen, deine Stichpunkte und die Textvorgaben.{' '}
            {local
              ? 'Das verbraucht dein ChatGPT-Kontingent.'
              : 'Die API kann nach Verbrauch der Gutschrift kostenpflichtig sein. Dein ChatGPT-Abo bleibt unberührt.'}
          </p>
          <p className="text-sm text-muted-foreground">
            Im privaten Verlauf landen nur Nutzungsdaten wie Modell, Tokenzahlen
            und Kostenschätzung. Deine Texte werden dort nicht gespeichert.{' '}
            <a
              className="underline underline-offset-4"
              href="/ai-usage"
              target="_blank"
              rel="noopener noreferrer">
              KI-Verbrauch öffnen
            </a>
          </p>
          <ModelPicker
            models={models}
            selection={selection}
            disabled={busy}
            onModelChange={(next) => choose(initialSelection(next))}
            onEffortChange={(next) => choose({ model, effort: next })}
          />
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
                  effort,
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
            <ChatGPTUsageLink primary />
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
      {receipt && <LastRequest usage={receipt} />}
      {result?.key === key && (
        <Variants
          key={JSON.stringify([language, result.variants])}
          variants={result.variants}
          index={result.selected}
          select={(selected) => save({ ...result, selected })}
          language={language}
          copies={copies}
          applyBoth={applyBoth}
          update={update}
        />
      )}
      {local && <ChatGPTWelcome open={welcome} onOpenChange={greet} />}
    </section>
  );
}
