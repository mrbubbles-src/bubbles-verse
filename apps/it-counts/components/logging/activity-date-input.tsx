'use client';

import { Input } from '@bubbles/ui/shadcn/input';
import { Label } from '@bubbles/ui/shadcn/label';

import { useCopy } from '@/i18n/client';

type ActivityDateInputProps = {
  value: string;
  today: string;
  disabled: boolean;
  error: string;
  onChange: (value: string) => void;
};

/** Limit log dates to today and connect invalid input to the inline explanation. */
export function ActivityDateInput({
  value,
  today,
  disabled,
  error,
  onChange,
}: ActivityDateInputProps) {
  const { t } = useCopy();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="activity-date" className="text-sm font-medium">
        {t('Date')}
      </Label>
      <Input
        id="activity-date"
        type="date"
        value={value}
        max={today}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'activity-date-error' : undefined}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
      />
      {error && (
        <p
          id="activity-date-error"
          role="alert"
          className="text-sm/6 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
