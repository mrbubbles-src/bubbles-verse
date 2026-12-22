'use client';

import type {
  ChatGPTProfile,
  ProjectTextRequest,
} from '@/lib/project-texts/contract';

import { useState } from 'react';

import { ChatGptIcon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

type Props = {
  busy: boolean;
  profiles: ChatGPTProfile[];
  url: string;
  send: (input: ProjectTextRequest, tab?: Window | null) => Promise<void>;
};

/** Never replace the editor's tab. Keep a plain link available for popup blockers. */
export function LocalSignIn({ busy, profiles, url, send }: Props) {
  const [choice, setChoice] = useState<string>();
  const selected =
    profiles.find((item) => item.id === choice)?.id ??
    (choice === 'new' ? 'new' : (profiles[0]?.id ?? 'new'));
  const items = [
    ...profiles.map(({ id, label }) => ({ value: id, label })),
    { value: 'new', label: 'Neues ChatGPT-Konto verbinden' },
  ];
  function connect() {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    void send(
      {
        source: 'chatgpt',
        action: 'connect',
        profileId: selected === 'new' ? undefined : selected,
      },
      tab
    );
  }

  return (
    <div className="space-y-3">
      {url ? (
        <>
          <p className="text-sm text-muted-foreground">
            Bestätige die Nutzung deines ChatGPT-Plans im neuen Tab. Der Link
            gilt zehn Minuten.
          </p>
          <a
            href={url}
            className="block text-sm font-medium text-primary underline underline-offset-4"
            target="_blank"
            rel="noopener noreferrer">
            Anmeldung erneut öffnen
          </a>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={busy}
              onClick={() => send({ source: 'chatgpt', action: 'status' })}>
              Verbindung prüfen
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={() => send({ source: 'chatgpt', action: 'disconnect' })}>
              Abbrechen
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Hier kannst du deinen eigenen ChatGPT-Plan nutzen. Die Verbindung
            bleibt auf diesem Rechner.
          </p>
          {profiles.length > 0 && (
            <Select
              items={items}
              value={selected}
              onValueChange={(v) => setChoice(v ?? undefined)}
              disabled={busy}>
              <SelectTrigger
                aria-label="ChatGPT-Konto"
                className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            type="button"
            data-oai-siwc-button=""
            className="max-w-full bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85"
            disabled={busy}
            onClick={connect}>
            <HugeiconsIcon icon={ChatGptIcon} data-icon="inline-start" />
            Continue with ChatGPT
          </Button>
        </>
      )}
    </div>
  );
}
