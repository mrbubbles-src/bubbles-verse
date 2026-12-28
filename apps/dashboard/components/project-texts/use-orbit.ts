'use client';

import type {
  ChatGPTProfile,
  ProjectModel,
  ProjectTextReply,
  ProjectTextRequest,
  ProjectTextSource,
  ProjectTranslation,
} from '@/lib/project-texts/contract';
import type { TranslatedCopy } from '@/lib/project-texts/translation';
import type { ModelSelection } from '@bubbles/ai-ui/options';
import type { UsageReceipt } from '@bubbles/ai/usage';

import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { useCopy } from '@/i18n/client';

type Options = {
  sources: readonly ProjectTextSource[];
  taskKey: string;
  setBusy: (busy: boolean) => void;
  busy: boolean;
};

const messages = {
  access: 'Dieser Zugang ist hier nicht verfügbar. Bitte lade die Seite neu.',
  limit:
    'Das Kontingent oder das Anfragelimit ist erreicht. Es wird nicht automatisch erneut angefragt.',
  connection:
    'Die Verbindung ist abgelaufen oder nicht freigegeben. Bitte prüfe deinen Zugang.',
  input: 'Bitte prüfe deine Eingaben und die Textlängen.',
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

/** Both editing tasks share an explicit billing source, model and account. */
export function useOrbit({ sources, taskKey, busy, setBusy }: Options) {
  const { t, label } = useCopy();
  const router = useRouter();

  const [source, selectSource] = useState<ProjectTextSource>(sources[0]!);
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
  const [result, save] = useState<
    { key: string } & (
      | { variants: ProjectTranslation[]; selected: number }
      | { fields: TranslatedCopy }
    )
  >();
  const inFlight = useRef(false);
  const local = process.env.NODE_ENV !== 'production' && source === 'chatgpt';
  const key = JSON.stringify([source, taskKey, model, effort, profile?.id]);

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
    if (
      input.action === 'suggest' ||
      input.action === 'translate' ||
      input.action === 'disconnect'
    ) {
      setReceipt(undefined);
      save(undefined);
    }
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
      // Error responses can include a usage receipt, but must never supply
      // usable model results, connection status or an authorization URL.
      const failed = !response.ok;
      const reply: ProjectTextReply = await response.json();
      if (failed && reply.kind !== 'error') throw new Error('Request failed');
      // The usage overview also changes when a failed request was billed.
      if ('usage' in reply && reply.usage?.saved) router.refresh();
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
              t(
                'Modelle sind gerade nicht erreichbar. Du kannst die Verbindung trotzdem trennen.'
              )
            );
          else if (!reply.models.length)
            setNotice(t('Für dieses Konto ist gerade kein Modell verfügbar.'));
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
          setProfiles(
            reply.profiles.map((profile) => ({
              ...profile,
              label: profile.label.replace(
                /^Konto (\d+)(?= · |$)/,
                (_match, id: string) => t('Konto {0}', id)
              ),
            }))
          );
          setModels(null);
          choose({ model: '' });
          save(undefined);
          if (input.action === 'disconnect') {
            setAuthUrl('');
            setNotice(
              reply.revocationPending
                ? t(
                    'Lokal getrennt. Bitte prüfe den Widerruf in den ChatGPT-Einstellungen.'
                  )
                : profile
                  ? t('Die Verbindung wurde getrennt.')
                  : t('Anmeldung abgebrochen.')
            );
            offerUsage(!!reply.revocationPending);
          } else if (authUrl && reply.pending) {
            setNotice(
              t(
                'Die Anmeldung ist noch nicht bestätigt. Bitte schließe sie im anderen Tab ab.'
              )
            );
          } else if (authUrl) {
            setAuthUrl('');
            setNotice(
              t(
                'Die Anmeldung wurde abgebrochen oder ist abgelaufen. Du kannst sie erneut starten.'
              )
            );
          }
          break;
        case 'translation':
          setReceipt(reply.usage);
          save({ key, fields: reply.fields });
          break;
        case 'suggestions':
          setReceipt(reply.usage);
          save({ key, variants: reply.variants, selected: 0 });
          break;
        case 'error':
          if (reply.usage) setReceipt(reply.usage);
          setNotice(label(messages[reply.error]));
          offerUsage(reply.error === 'limit');
          if (reply.error === 'connection' && input.source === 'chatgpt') {
            setModels(null);
            setAuthUrl('');
            choose({ model: '' });
            save(undefined);
          }
          break;
        default:
          setNotice(label(messages.request));
      }
    } catch {
      setNotice(label(messages.request));
    } finally {
      if (tab && !authorized) tab.close();
      inFlight.current = false;
      setBusy(false);
    }
  }

  return {
    source,
    local,
    models,
    authUrl,
    profile,
    profiles,
    welcome,
    greet,
    receipt,
    selection,
    notice,
    manageUsage,
    changeSource,
    send,
    chooseModel: (next: ProjectModel) => choose(initialSelection(next)),
    chooseEffort: (next: ModelSelection['effort']) =>
      choose({ model, effort: next }),
    result: result?.key === key ? result : undefined,
    selectVariant: (selected: number) => {
      if (result && 'variants' in result) save({ ...result, selected });
    },
    clear: () => save(undefined),
  };
}
