'use client';

import { useEffect, useState } from 'react';

import Image from 'next/image';

import { useCopy } from '@/i18n/client';
import VaultyIcon from '@/public/images/icon.png';

const logLines = [
  '> sudo vault -e -f vaulty.core',
  'Passwort:',
  'Kernelmodule starten…',
  'Lade knowledge.mdx…',
  'Indiziere draft.cache…',
  'Lese Metadaten aus meta.sys…',
  'Prüfe Systemintegrität…',
  'Alle Systeme bereit ✔︎',
  '### Vaulty-Kern gestartet ###',
  'Lade vaulty.assets',
  'Lade vaulty.config.json',
  'Richte vaulty.database.postgresql ein',
  'Verbinde mit vaulty.network…',
  'Baue sichere Verbindung auf…',
  'Verbindung hergestellt ✔︎',
  'Richte user.preferences ein…',
  'Lade vaulty.theme.css',
  'Wende dunkles Design an',
  'Design übernommen ✔︎',
  'Lade vaulty.extensions',
  '⊕ Aktiviere vaulty.encryption',
  '⊕ Aktiviere vaulty.backup',
  '⊕ Aktiviere vaulty.sync',
  '⊕ Aktiviere vaulty.notifications',
  '⊕ Aktiviere vaulty.security',
  '⊕ Aktiviere vaulty.performance',
  '⊕ Aktiviere vaulty.integrations',
  '⊕ Aktiviere vaulty.updates',
  '⊕ Aktiviere vaulty.privacy',
  '⊕ Aktiviere vaulty.terms',
  '### Vaulty ist bereit ###',
  'Bereite Ansicht vor…',
];

const Loading = () => {
  const { t, label } = useCopy();

  const [visibleLines, setVisibleLines] = useState<string[]>([]);

  useEffect(() => {
    let index = -1;
    const interval = setInterval(() => {
      if (index < logLines.length) {
        index++;
        const nextLine = logLines[index];
        if (nextLine) {
          setVisibleLines((prev) => [...prev, nextLine]);
        }
      } else {
        clearInterval(interval);
      }
    }, 600);

    return () => clearInterval(interval);
  }, []);

  return (
    <section className="flex h-screen flex-col items-center justify-center px-4 text-center">
      <Image
        src={VaultyIcon}
        alt={t('Symbol von Vaulty')}
        width={250}
        height={250}
        className="drop-shadow motion-safe:animate-pulse"
      />
      <div className="max-w-full text-left font-code text-sm text-muted-foreground">
        {visibleLines.map((line, i) => (
          <p
            key={`${i}-${label(line)}`}
            className="font-semibold wrap-anywhere whitespace-pre-wrap text-accent-foreground">
            {line}
          </p>
        ))}
        {visibleLines.length < logLines.length && (
          <p className="motion-safe:animate-pulse">▍</p>
        )}
      </div>
    </section>
  );
};

export default Loading;
