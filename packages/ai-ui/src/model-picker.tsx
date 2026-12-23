'use client';

import { useId } from 'react';

import { HelpTip, OverflowTooltip } from '@bubbles/ui/components/text-hint';
import { Field, FieldLabel } from '@bubbles/ui/shadcn/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import type { ModelOption, ModelSelection, ReasoningEffort } from './options';
import { useCopy } from './i18n/client';

const effortLabels: Record<ReasoningEffort, string> = {
  none: 'Aus',
  minimal: 'Minimal',
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  xhigh: 'Sehr hoch',
  max: 'Maximal',
};

type Props = {
  models: readonly ModelOption[];
  selection: ModelSelection;
  disabled?: boolean;
  onModelChange: (model: ModelOption) => void;
  onEffortChange: (effort: ReasoningEffort | undefined) => void;
};

/** Controlled model selection. Each app owns its defaults and validates the submitted values. */
export function ModelPicker({
  models,
  selection,
  disabled,
  onModelChange,
  onEffortChange,
}: Props) {
  const { t, label } = useCopy();

  const id = useId();
  const levels = models.find((item) => item.id === selection.model)?.efforts;
  const showLevels = !!levels?.length;
  const efforts =
    levels?.map((value) => ({ value, label: label(effortLabels[value]) })) ??
    [];
  const items = [{ value: 'auto', label: t('Modellstandard') }, ...efforts];
  return (
    <div className="@container">
      <div
        className={
          showLevels
            ? 'grid min-w-0 gap-3 @sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]'
            : 'grid min-w-0'
        }>
        <Field className="min-w-0 gap-1.5">
          <FieldLabel htmlFor={id + '-model'}>{t('Modell')}</FieldLabel>
          <Select
            items={models.map((item) => ({
              label: item.label,
              value: item.id,
            }))}
            value={selection.model || null}
            disabled={disabled || !models.length}
            onValueChange={(value) => {
              const next = models.find((item) => item.id === value);
              if (next) onModelChange(next);
            }}>
            <OverflowTooltip
              text={
                models.find((m) => m.id === selection.model)?.label ??
                t('Modell wählen')
              }>
              <SelectTrigger
                id={id + '-model'}
                aria-label={t('Modell')}
                className="w-full min-w-0 data-[size=default]:h-10">
                <SelectValue
                  className="min-w-0 truncate"
                  placeholder={t('Modell wählen')}
                />
              </SelectTrigger>
            </OverflowTooltip>
            <SelectContent>
              <SelectGroup>
                {models.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {showLevels && (
          <Field className="min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <FieldLabel htmlFor={id + '-effort'}>{t('Denkstufe')}</FieldLabel>
              <HelpTip label={t('Denkstufe erklären')}>
                {t(
                  'Höhere Stufen geben dem Modell mehr Zeit zum Nachdenken und können mehr Tokens verbrauchen. Bei Modellstandard entscheidet das Modell.'
                )}
              </HelpTip>
            </div>
            <Select
              items={items}
              value={selection.effort ?? 'auto'}
              disabled={disabled}
              onValueChange={(value) =>
                onEffortChange(levels.find((level) => level === value))
              }>
              <OverflowTooltip
                text={
                  selection.effort
                    ? label(effortLabels[selection.effort])
                    : t('Modellstandard')
                }>
                <SelectTrigger
                  id={id + '-effort'}
                  aria-label={t('Denkstufe')}
                  className="w-full min-w-0 data-[size=default]:h-10">
                  <SelectValue className="min-w-0 truncate" />
                </SelectTrigger>
              </OverflowTooltip>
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
          </Field>
        )}
      </div>
    </div>
  );
}
