'use client';

import type { ComponentProps } from 'react';

import { useRef, useState } from 'react';

import { HugeiconsIcon, Upload01Icon } from '../lib/hugeicons';
import { cn } from '../lib/utils';
import { useLanguage } from './language-provider';
import { Input } from './shadcn/input';

type DropOptions = {
  disabled?: boolean;
  onFile: (file: File) => void;
  onReject: (message: string) => void;
};

/** Handle files only. Leave text, links and sortable rows to their own controls. */
export function useFileDrop({ disabled, onFile, onReject }: DropOptions) {
  const de = useLanguage() === 'de';
  const [dragging, setDragging] = useState(false);

  function handle(event: React.DragEvent<HTMLElement>) {
    const data = event.dataTransfer;
    if (!data.types?.includes('Files') && !data.files?.length) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'drop') {
      setDragging(false);
      if (disabled) return;
      if (data.files.length === 1 && data.files[0]) onFile(data.files[0]);
      else
        onReject(
          de ? 'Bitte nur eine Datei ablegen.' : 'Drop one file at a time.'
        );
    } else {
      data.dropEffect = disabled ? 'none' : 'copy';
      if (event.type === 'dragenter' && !disabled) setDragging(true);
    }
  }

  return {
    dragging: dragging && !disabled,
    dropProps: {
      onDragEnter: handle,
      onDragOver: handle,
      onDragLeave(event: React.DragEvent<HTMLElement>) {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        setDragging(false);
      },
      onDrop: handle,
    },
  };
}

type FileDropInputProps = Pick<
  ComponentProps<'input'>,
  'id' | 'aria-label' | 'aria-describedby' | 'disabled'
> & {
  accept: string;
  action?: string;
  onFile: (file: File, input: HTMLInputElement) => void;
  onReject: (message: string) => void;
};

export function FileDropInput({
  accept,
  action,
  disabled,
  onFile,
  onReject,
  ...props
}: FileDropInputProps) {
  const de = useLanguage() === 'de';
  const input = useRef<HTMLInputElement>(null);

  function choose(file: File) {
    if (!input.current || disabled) return;
    const allowed = accept
      .toLowerCase()
      .split(',')
      .map((type) => type.trim());
    if (
      !allowed.some((type) =>
        type.startsWith('.')
          ? file.name.toLowerCase().endsWith(type)
          : type === file.type.toLowerCase()
      )
    ) {
      onReject(
        de
          ? 'Dieses Dateiformat wird nicht unterstützt.'
          : 'This file format is not supported.'
      );
      return;
    }
    onFile(file, input.current);
  }

  const { dragging, dropProps } = useFileDrop({
    disabled,
    onFile: choose,
    onReject,
  });
  return (
    <div
      {...dropProps}
      data-slot="file-drop"
      data-dragging={dragging || undefined}
      className={cn(
        'relative flex min-h-14 w-full min-w-0 items-center justify-center gap-2 rounded-xs border border-dashed border-foreground/30 px-3 py-2 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring motion-safe:transition-colors',
        disabled
          ? 'cursor-not-allowed opacity-60'
          : 'hover:border-primary hover:bg-primary/5',
        dragging &&
          'border-primary bg-primary/10 text-foreground ring-2 ring-primary'
      )}>
      <HugeiconsIcon
        aria-hidden
        icon={Upload01Icon}
        className={cn(
          'size-4 shrink-0 text-primary motion-safe:transition-transform',
          dragging && 'motion-safe:-translate-y-0.5'
        )}
      />
      <span aria-hidden className="min-w-0 text-center wrap-anywhere">
        <span className="font-medium text-primary">
          {action ?? (de ? 'Datei auswählen' : 'Choose a file')}
        </span>
        {!disabled && (de ? ' oder hier ablegen' : ' or drop it here')}
      </span>
      <Input
        {...props}
        ref={input}
        type="file"
        accept={accept}
        disabled={disabled}
        className="absolute inset-0 h-full cursor-pointer opacity-0 file:cursor-pointer disabled:opacity-0"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) choose(file);
        }}
      />
    </div>
  );
}
