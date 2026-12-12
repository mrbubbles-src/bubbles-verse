'use client';

import type { ReactElement, ReactNode } from 'react';

import { useState } from 'react';

import { cn } from '@bubbles/ui/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@bubbles/ui/shadcn/dialog';

type DialogSurface = 'dialog' | 'alert';
type DialogSize = 'sm' | 'md' | 'lg';
type AlertSize = 'default' | 'sm';

type StagedConfirmDialogStep = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  kind?: DialogSurface;
  dialogSize?: DialogSize;
  alertSize?: AlertSize;
};

type StagedConfirmDialogFirstStep = StagedConfirmDialogStep & {
  cancelLabel?: ReactNode;
  confirmLabel: ReactNode;
  confirmVariant?: React.ComponentProps<typeof Button>['variant'];
};

export type StagedConfirmDialogProps = {
  trigger: ReactElement;
  firstStep: StagedConfirmDialogFirstStep;
  secondStep: StagedConfirmDialogStep;
};

const DIALOG_SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-xl',
};

/**
 * Renders a shared two-step confirmation flow for destructive actions.
 *
 * The first step gives users one explicit pause before the second step shows
 * the irreversible action body, such as a server form submit or async delete
 * control.
 *
 * @param props Trigger plus both confirmation-step definitions.
 * @returns A shared staged confirmation dialog flow.
 */
export function StagedConfirmDialog({
  trigger,
  firstStep,
  secondStep,
}: StagedConfirmDialogProps) {
  const [step, setStep] = useState<'first' | 'second' | null>(null);
  const close = () => setStep(null);
  const advance = () => setStep('second');
  const cancelLabel = firstStep.cancelLabel ?? 'Abbrechen';
  const variant = firstStep.confirmVariant ?? 'destructive';

  return (
    <>
      <ConfirmationSurface
        step={firstStep}
        trigger={trigger}
        open={step === 'first'}
        onOpenChange={(open) => {
          // A delayed close from the first surface must not dismiss the second one.
          setStep((active) =>
            open ? 'first' : active === 'first' ? null : active
          );
        }}>
        {firstStep.kind === 'dialog' ? (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {cancelLabel}
            </Button>
            <Button type="button" variant={variant} onClick={advance}>
              {firstStep.confirmLabel}
            </Button>
          </DialogFooter>
        ) : (
          <AlertDialogFooter>
            <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant={variant}
              onClick={advance}>
              {firstStep.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        )}
      </ConfirmationSurface>
      <ConfirmationSurface
        step={secondStep}
        open={step === 'second'}
        onOpenChange={(open) => {
          if (!open) setStep((active) => (active === 'second' ? null : active));
        }}
      />
    </>
  );
}

/** Render a labeled shadcn dialog or alert with the caller's step content and optional controls. */
function ConfirmationSurface({
  step,
  trigger,
  open,
  onOpenChange,
  children,
}: {
  step: StagedConfirmDialogStep;
  trigger?: ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children?: ReactNode;
}) {
  if (step.kind === 'dialog') {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {trigger && <DialogTrigger render={trigger} />}
        <DialogContent
          className={cn(
            'max-w-[calc(100%-1.5rem)] gap-5 p-5 text-lg',
            DIALOG_SIZE_CLASSES[step.dialogSize ?? 'sm'],
            step.className
          )}>
          <DialogHeader>
            <DialogTitle>{step.title}</DialogTitle>
            {step.description ? (
              <DialogDescription>{step.description}</DialogDescription>
            ) : null}
          </DialogHeader>
          {step.children}
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent
        size={step.alertSize ?? (trigger ? 'sm' : 'default')}
        className={cn('text-lg', step.className)}>
        <AlertDialogHeader>
          <AlertDialogTitle>{step.title}</AlertDialogTitle>
          {step.description ? (
            <AlertDialogDescription>{step.description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {step.children}
        {children}
      </AlertDialogContent>
    </AlertDialog>
  );
}
