'use client';

import type {
  ProjectCopy,
  ProjectCopyField,
} from '@bubbles/website-content/project-copy';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';

export function Variants({
  variants,
  index,
  select,
  draft,
  update,
}: {
  variants: ProjectCopy[];
  index: number;
  select: (index: number) => void;
  draft: ProjectCopy;
  update: (field: ProjectCopyField, value: string) => void;
}) {
  const [replacing, confirm] = useState<{
    field: ProjectCopyField;
    previous: string;
  } | null>(null);
  const choice = variants[index];
  if (!choice) return null;
  function apply(field: ProjectCopyField, value: string) {
    update(field, value);
    confirm(null);
  }
  return (
    <div className="space-y-5">
      {variants.length > 1 && (
        <div
          role="group"
          aria-label="Textvariante"
          className="flex flex-wrap gap-1">
          {variants.map((item, i) => (
            <Button
              key={item.featuredDescription + i}
              type="button"
              aria-pressed={i === index}
              variant={i === index ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => {
                select(i);
                confirm(null);
              }}>
              {i === 0 ? 'Variante A' : 'Variante B'}
            </Button>
          ))}
        </div>
      )}
      {(['featuredDescription', 'shortDescription'] as const).map((field) => {
        const value = choice[field];
        const label =
          field === 'featuredDescription' ? 'Langen Text' : 'Kurztext';
        const hasText = draft[field].trim().length > 0;
        const isCurrent = draft[field] === value;
        const warning =
          replacing?.field === field && replacing.previous === draft[field];
        return (
          <div key={field} className="space-y-2">
            <p className="text-sm font-semibold text-primary">
              {field === 'featuredDescription'
                ? 'Angepinnt'
                : 'Weitere Projekte'}
            </p>
            <p className="leading-relaxed wrap-anywhere">{value}</p>
            {warning ? (
              <div
                className="space-y-2"
                role="group"
                aria-label="Text ersetzen">
                <p>Den bisherigen Text in diesem Feld ersetzen?</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => apply(field, value)}>
                    Ersetzen
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => confirm(null)}>
                    Behalten
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isCurrent}
                onClick={() =>
                  hasText
                    ? confirm({ field, previous: draft[field] })
                    : apply(field, value)
                }>
                {isCurrent ? 'Übernommen' : label + ' übernehmen'}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
