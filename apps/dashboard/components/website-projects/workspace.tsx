'use client';

import type { ProjectTextSource } from '@/lib/project-texts/contract';
import type { ProjectRecord } from '@/lib/website-projects/contract';
import type {
  MascotOptions,
  ProjectStage,
} from '@bubbles/website-content/projects';

import { useRef, useState } from 'react';

import Image from 'next/image';

import {
  Add01Icon,
  ArrowUpRight01Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button, buttonVariants } from '@bubbles/ui/shadcn/button';

import { ProjectTextEditor } from '@/components/project-texts/editor';
import { OrderEditor } from '@/components/website-order/order-editor';
import {
  applyOrder,
  byPublication,
  orderItem,
} from '@/components/website-order/placement';
import { useCopy } from '@/i18n/client';
import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import { ProjectCover } from './project-media';

interface Props {
  initial: ProjectRecord[];
  mascots?: MascotOptions;
  sources: readonly ProjectTextSource[];
  stage: ProjectStage;
  website: string;
}

export type EditingProject = Pick<Props, 'stage' | 'website' | 'mascots'> & {
  record?: ProjectRecord;
  rows: ProjectRecord[];
  onChange: (result: ProjectRecord) => void;
  onBack: () => void;
};

function projectStatus(row: ProjectRecord) {
  if (row.publishedRevision === null) return 'Entwurf';
  return row.publishedRevision === row.revision
    ? 'Veröffentlicht'
    : 'Änderungen im Entwurf';
}

function ProjectRow({
  row,
  website,
  open,
}: {
  row: ProjectRecord;
  website: string;
  open: () => void;
}) {
  const { t, label } = useCopy();

  const { title, image } = row.draft;
  const pin = row.publishedPin;
  return (
    <button
      type="button"
      aria-label={title + t(' bearbeiten')}
      onClick={open}
      className={
        'group relative flex min-w-0 cursor-pointer gap-3 rounded-lg text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring ' +
        (pin ? 'flex-col' : 'items-center py-2 sm:gap-5')
      }>
      <span
        className={
          'relative block shrink-0 overflow-hidden rounded-md bg-muted/50 ' +
          (pin ? 'aspect-[16/10] w-full' : 'aspect-video w-20 sm:w-32')
        }>
        <ProjectCover image={image} website={website} />
        {pin && (
          <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-md bg-background/95 text-sm font-semibold text-foreground tabular-nums shadow-sm">
            <span className="sr-only">{t('Platz')} </span>
            {pin}
          </span>
        )}
      </span>
      <span
        className={
          'flex min-w-0 flex-1 items-center justify-between gap-1 ' +
          (pin ? 'w-full' : '')
        }>
        <span
          className={
            'flex min-w-0 flex-1 flex-col gap-1 ' +
            (pin
              ? ''
              : 'sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pr-5')
          }>
          <span className="font-heading text-base leading-snug font-semibold wrap-anywhere transition-colors group-hover:text-primary group-focus-visible:text-primary sm:text-lg">
            {title}
          </span>
          <span
            className={
              'text-sm leading-snug ' +
              (row.publishedRevision !== row.revision
                ? 'text-primary'
                : 'text-muted-foreground')
            }>
            {label(projectStatus(row))}
            {row.publishedRevision !== null &&
              (row.draft.pin ?? null) !== pin && (
                <span className="block">
                  {t('Entwurf ·')}{' '}
                  {row.draft.pin
                    ? t('Platz {0}', row.draft.pin)
                    : t('Weitere Projekte')}
                </span>
              )}
          </span>
        </span>
        <HugeiconsIcon
          icon={PencilEdit01Icon}
          className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
        />
      </span>
    </button>
  );
}

/** Keep the tab's last confirmed record, including the revision used to detect conflicting edits. */
export function ProjectWorkspace({
  initial,
  sources,
  stage,
  website,
  mascots,
}: Props) {
  const { t, language } = useCopy();

  const [rows, setRows] = useState(initial);
  const [arranging, setArranging] = useState(false);
  const [selected, select] = useState<string | null>();
  const heading = useRef<HTMLHeadingElement>(null);
  function navigate(id?: string | null) {
    setArranging(false);
    select(id);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: 'start' });
    });
  }
  if (selected !== undefined)
    return (
      <ProjectTextEditor
        headingRef={heading}
        sources={sources}
        workspace={{
          stage,
          mascots,
          website,
          rows,
          record: rows.find((item) => item.id === selected),
          onBack: () => navigate(),
          onChange: (next) => {
            setRows((previous) => [
              ...previous.filter((item) => item.id !== next.id),
              next,
            ]);
            select(next.id);
          },
        }}
      />
    );
  const featured = rows
    .filter((row) => row.publishedPin !== null)
    .sort((a, b) => a.publishedPin! - b.publishedPin!);
  const others = rows
    .filter(
      (row) => row.publishedPin === null && row.publishedRevision !== null
    )
    .sort(byPublication);
  const drafts = rows.filter((row) => row.publishedRevision === null);
  if (arranging)
    return (
      <OrderEditor
        stage={stage}
        section="projects"
        title={t('Projekte')}
        featured={featured.map((row) => orderItem(row, language))}
        items={others.map((row) => orderItem(row, language))}
        onBack={() => navigate()}
        onSaved={(changes) => {
          setRows((current) => applyOrder(current, changes));
          navigate();
        }}
      />
    );
  const local = stage === 'development';
  function entry(row: ProjectRecord) {
    return (
      <ProjectRow
        key={row.id}
        row={row}
        open={() => navigate(row.id)}
        website={website}
      />
    );
  }
  return (
    <section className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-8 pb-12 sm:gap-10">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Image
            src={Orbit}
            alt=""
            className="size-16 shrink-0 object-contain sm:size-20"
            unoptimized
          />
          <div className="min-w-0 space-y-1">
            <h1
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-32 font-heading text-3xl font-semibold tracking-tight outline-none sm:text-4xl">
              {t('Projekte')}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {local
                ? t('Entwicklung · Nur auf deiner lokalen Website')
                : t('Produktion · Öffentliche Website')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <a
            className={buttonVariants({ variant: 'ghost', size: 'lg' })}
            href={website + '/' + language + '#projekte'}
            target="_blank"
            rel="noopener noreferrer">
            Website{' '}
            <HugeiconsIcon icon={ArrowUpRight01Icon} data-icon="inline-end" />
          </a>
          {(featured.length > 1 || others.length > 1) && (
            <Button
              size="lg"
              variant="outline"
              onClick={() => setArranging(true)}>
              {t('Anordnen')}
            </Button>
          )}
          <Button size="lg" onClick={() => navigate(null)}>
            <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
            {t('Neues Projekt')}
          </Button>
        </div>
      </header>
      {Boolean(rows.length) && (
        <section className="space-y-4" aria-labelledby="pinned-heading">
          <div className="flex items-center gap-3">
            <h2
              id="pinned-heading"
              className="font-heading text-xl font-semibold sm:text-2xl">
              {t('Angepinnt')}
            </h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {featured.length} {t('von 4')}
            </span>
          </div>
          {featured.length ? (
            <div className="grid grid-cols-1 gap-x-4 gap-y-7 min-[370px]:grid-cols-2 lg:gap-x-6 xl:grid-cols-4">
              {featured.map(entry)}
            </div>
          ) : (
            <p className="text-muted-foreground">
              {t('Du kannst bis zu vier Projekte hervorheben.')}
            </p>
          )}
        </section>
      )}
      {Boolean(others.length) && (
        <section className="space-y-3" aria-labelledby="other-heading">
          <h2
            id="other-heading"
            className="font-heading text-xl font-semibold sm:text-2xl">
            {t('Weitere Projekte')}
          </h2>
          <div className="grid gap-2">{others.map(entry)}</div>
        </section>
      )}
      {Boolean(drafts.length) && (
        <section className="space-y-3" aria-labelledby="draft-heading">
          <h2
            id="draft-heading"
            className="font-heading text-xl font-semibold sm:text-2xl">
            {t('Entwürfe')}
          </h2>
          <div className="grid gap-2">{drafts.map(entry)}</div>
        </section>
      )}
      {!rows.length && (
        <p className="max-w-prose text-pretty text-muted-foreground">
          {t(
            'Deine Projektliste ist leer. Lege dein erstes Projekt als Entwurf an und veröffentliche es, sobald beide Sprachen fertig sind.'
          )}
        </p>
      )}
    </section>
  );
}
