'use client';

import type {
  ProjectLanguage,
  ProjectTextSource,
  ProjectTranslation,
} from '@/lib/project-texts/contract';
import type { ProjectCopyField } from '@bubbles/website-content/project-copy';
import type { ReactNode } from 'react';

import { useState } from 'react';

import {
  ChatGPTUsageLink,
  ChatGPTWelcome,
  LocalChatGPTSignIn,
} from '@bubbles/ai-ui/chatgpt';
import { ModelPicker } from '@bubbles/ai-ui/model-picker';
import {
  BulbIcon,
  HugeiconsIcon,
  LanguageCircleIcon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

import type { TranslationGroup } from './translation';
import { LastRequest } from '@/components/ai-usage/last-request';
import { useCopy } from '@/i18n/client';
import {
  TranslationPicker,
  TranslationPreview,
  useTranslation,
} from './translation';
import { useOrbit } from './use-orbit';
import { Variants } from './variants';

type Suggestions = {
  copies: ProjectTranslation;
  applyBoth: (choice: ProjectTranslation) => void;
  title: string;
  notes: string;
  update: (field: ProjectCopyField, value: string) => void;
  notesInput?: ReactNode;
};

type Props = {
  sources: readonly ProjectTextSource[];
  groups: TranslationGroup[];
  language: ProjectLanguage;
  changeLanguage: (next: ProjectLanguage) => void;
  suggestions?: Suggestions;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

/** Status is opt-in. The second, explicitly labelled action runs the selected task once. */
export function OrbitPanel({
  sources,
  language,
  changeLanguage,
  suggestions,
  groups,
  busy,
  setBusy,
}: Props) {
  const { t, href } = useCopy();

  const [mode, show] = useState<'suggest' | 'translate'>();
  const translating = mode === 'translate';
  const translation = useTranslation(groups, language);
  const taskKey = JSON.stringify(
    translating
      ? [
          translation.group.id,
          translation.input,
          translation.group.copy[translation.to],
        ]
      : [suggestions?.title, suggestions?.notes]
  );
  const {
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
    chooseModel,
    chooseEffort,
    result,
    selectVariant,
    clear,
  } = useOrbit({ sources, busy, setBusy, taskKey });
  const { model, effort } = selection;
  function open(task: 'suggest' | 'translate') {
    show(task);
    void send({ source, action: 'status' });
  }
  function run() {
    const settings = {
      source,
      model,
      ...(local && { profileId: profile?.id }),
      effort,
    };
    if (translating && translation.input)
      void send({
        ...settings,
        action: 'translate',
        content: translation.input,
      });
    else if (!translating && suggestions)
      void send({
        ...settings,
        action: 'suggest',
        title: suggestions.title,
        notes: suggestions.notes,
      });
  }

  if (!mode)
    return (
      <div className="flex flex-wrap gap-2">
        {suggestions && (
          <Button
            type="button"
            disabled={busy}
            variant="outline"
            onClick={() => open('suggest')}>
            <HugeiconsIcon icon={BulbIcon} data-icon="inline-start" />
            {suggestions.notesInput
              ? t('Textvorschläge mit Orbit')
              : t('KI-Vorschläge einblenden')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => open('translate')}>
          <HugeiconsIcon icon={LanguageCircleIcon} data-icon="inline-start" />
          {translation.name}
        </Button>
      </div>
    );

  return (
    <section
      aria-label={translating ? t('Mit Orbit übersetzen') : t('KI-Vorschläge')}
      className="min-w-0 space-y-4 rounded-lg bg-card/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <HugeiconsIcon
            icon={translating ? LanguageCircleIcon : BulbIcon}
            className="size-5 text-primary"
          />
          {translating ? translation.name : t('Vorschläge')}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => show(undefined)}>
          {t('Ausblenden')}
        </Button>
      </div>
      {translating ? (
        <TranslationPicker selection={translation} busy={busy} />
      ) : (
        suggestions?.notesInput
      )}
      {sources.length > 1 && (
        <div
          role="group"
          aria-label={t('Abrechnung')}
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
              {value === 'api' ? t('API-Guthaben') : t('ChatGPT-Abo')}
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
                {local ? t('Dein ChatGPT-Plan') : t('Dein API-Guthaben')}
              </strong>
            )}
            {local && <ChatGPTUsageLink />}
          </div>
          {local && profile && (
            <p className="text-sm wrap-anywhere">{profile.label}</p>
          )}
          <p className="text-sm text-muted-foreground">
            {translating
              ? t(
                  'OpenAI erhält nur die ausgewählten Ausgangstexte und die Übersetzungsvorgaben. Du prüfst die Vorschau vor der Übernahme.'
                )
              : t(
                  'Eine Anfrage liefert beide Sprachen. OpenAI erhält nur den Projektnamen, deine Stichpunkte und die Textvorgaben.'
                )}{' '}
            {local
              ? t('Das verbraucht dein ChatGPT-Kontingent.')
              : t(
                  'Die API kann nach Verbrauch der Gutschrift kostenpflichtig sein. Dein ChatGPT-Abo bleibt unberührt.'
                )}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(
              'Im privaten Verlauf landen nur Nutzungsdaten wie Modell, Tokenzahlen und Kostenschätzung. Deine Texte werden dort nicht gespeichert.'
            )}{' '}
            <a
              className="underline underline-offset-4"
              href={href('/ai-usage')}
              target="_blank"
              rel="noopener noreferrer">
              {t('KI-Verbrauch öffnen')}
            </a>
          </p>
          <ModelPicker
            models={models}
            selection={selection}
            disabled={busy}
            onModelChange={chooseModel}
            onEffortChange={chooseEffort}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={
                busy ||
                (translating
                  ? !translation.input
                  : !suggestions?.title.trim() || !suggestions?.notes.trim()) ||
                !model ||
                (local && !profile)
              }
              onClick={run}>
              {translating
                ? t('Übersetzung anfordern')
                : t('Vorschläge erstellen')}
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
                {t('Verbindung trennen')}
              </Button>
            )}
          </div>
        </div>
      )}
      <div role="status" className="space-y-2 text-sm text-muted-foreground">
        {busy ? t('Einen Moment …') : notice}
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
              {t('Status aktualisieren')}
            </Button>
          </div>
        )}
      </div>
      {receipt && <LastRequest usage={receipt} />}
      {result && 'variants' in result && suggestions && !translating && (
        <Variants
          key={JSON.stringify([language, result.variants])}
          variants={result.variants}
          index={result.selected}
          select={selectVariant}
          language={language}
          copies={suggestions.copies}
          applyBoth={suggestions.applyBoth}
          update={suggestions.update}
        />
      )}
      {result && 'fields' in result && translating && (
        <TranslationPreview
          selection={translation}
          values={result.fields}
          busy={busy}
          apply={() => {
            translation.group.apply(translation.to, result.fields);
            changeLanguage(translation.to);
            clear();
            show(undefined);
          }}
        />
      )}
      {local && <ChatGPTWelcome open={welcome} onOpenChange={greet} />}
    </section>
  );
}
