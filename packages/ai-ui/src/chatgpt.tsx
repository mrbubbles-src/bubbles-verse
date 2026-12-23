'use client';

import { useState } from 'react';

import { ChatGptIcon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import type { ChatGPTProfile } from './options';
import { useCopy } from './i18n/client';

type Props = {
  busy: boolean;
  profiles: ChatGPTProfile[];
  url: string;
  onConnect: (profileId: string | undefined, tab: Window | null) => void;
  onCheck: () => void;
  onCancel: () => void;
};

/** Never replace the editor's tab. Keep a plain link available for popup blockers. */
export function LocalChatGPTSignIn({
  busy,
  profiles,
  url,
  onConnect,
  onCheck,
  onCancel,
}: Props) {
  const { t } = useCopy();

  const [choice, setChoice] = useState<string>();
  const selected =
    profiles.find((item) => item.id === choice)?.id ??
    (choice === 'new' ? 'new' : (profiles[0]?.id ?? 'new'));
  const items = [
    ...profiles.map(({ id, label }) => ({ value: id, label })),
    { value: 'new', label: t('Neues ChatGPT-Konto verbinden') },
  ];
  function connect() {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    onConnect(selected === 'new' ? undefined : selected, tab);
  }

  return (
    <div className="space-y-3">
      {url ? (
        <>
          <p className="text-sm text-muted-foreground">
            {t('Bestätige die Nutzung deines ChatGPT-Plans im neuen Tab.')}
          </p>
          <a
            href={url}
            className="block text-sm font-medium text-primary underline underline-offset-4"
            target="_blank"
            rel="noopener noreferrer">
            {t('Anmeldung erneut öffnen')}
          </a>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy} onClick={onCheck}>
              {t('Verbindung prüfen')}
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={onCancel}>
              {t('Abbrechen')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t(
              'Hier kannst du deinen eigenen ChatGPT-Plan nutzen. Die Verbindung bleibt auf diesem Rechner.'
            )}
          </p>
          {profiles.length > 0 && (
            <Select
              items={items}
              value={selected}
              onValueChange={(v) => setChoice(v ?? undefined)}
              disabled={busy}>
              <SelectTrigger
                aria-label={t('ChatGPT-Konto')}
                className="w-full min-w-0 data-[size=default]:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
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

export function ChatGPTUsageLink({ primary = false }: { primary?: boolean }) {
  const { t } = useCopy();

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
      {t('Nutzung verwalten')}
    </a>
  );
}

export function ChatGPTWelcome({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useCopy();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Dein ChatGPT-Plan ist verbunden')}</DialogTitle>
          <DialogDescription>
            {t(
              'KI-Anfragen verwenden das Kontingent oder freigegebene Guthaben deines ChatGPT-Kontos. In ChatGPT kannst du das Limit für diese App ändern oder die Nutzung ausschalten.'
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <ChatGPTUsageLink />
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t('Verstanden')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
