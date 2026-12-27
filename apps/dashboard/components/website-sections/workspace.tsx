'use client';

import type { ProjectTextSource } from '@/lib/project-texts/contract';
import type { SectionRecord } from '@/lib/website-sections/contract';
import type { ProjectStage } from '@bubbles/website-content/projects';
import type { Section, SectionDraft } from '@bubbles/website-content/sections';

import { useRef, useState } from 'react';

import Image from 'next/image';

import { OverflowTooltip } from '@bubbles/ui/components/text-hint';
import {
  Add01Icon,
  ArrowUpRight01Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button, buttonVariants } from '@bubbles/ui/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';

import { OrderEditor } from '@/components/website-order/order-editor';
import {
  applyOrder,
  byPublication,
  orderItem,
} from '@/components/website-order/placement';
import { useCopy } from '@/i18n/client';
import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import { CareerMarker } from './career-marker';
import { SectionEditor } from './editor';
import { MascotArtwork } from './mascot-fields';

type Props = {
  section: Section;
  sources?: readonly ProjectTextSource[];
  initial: SectionRecord[];
  stage: ProjectStage;
  website: string;
};
type Kind = SectionDraft['kind'];

function Status({ row }: { row: SectionRecord }) {
  const { t } = useCopy();

  const current = row.publishedRevision === row.revision;
  return (
    <span
      className={
        'text-sm leading-snug ' +
        (current ? 'text-muted-foreground' : 'text-primary')
      }>
      {current
        ? t('Veröffentlicht')
        : row.publishedRevision
          ? t('Änderungen im Entwurf')
          : t('Entwurf')}
    </span>
  );
}

function Entry({
  row,
  website,
  open,
}: {
  row: SectionRecord;
  website: string;
  open: () => void;
}) {
  const { t, language } = useCopy();
  const fallback = language === 'en' ? 'de' : 'en';
  const { draft } = row;
  if (draft.kind === 'intro') return null;
  const pencil = (
    <HugeiconsIcon
      icon={PencilEdit01Icon}
      className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
    />
  );
  if (draft.kind === 'mascot')
    return (
      <button
        type="button"
        aria-label={draft.name + t(' bearbeiten')}
        onClick={open}
        className="group flex min-w-0 cursor-pointer flex-col gap-2 rounded-lg text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
        <span className="relative mb-2 flex aspect-[5/4] w-full items-center justify-center">
          <span className="absolute inset-2 rounded-full bg-primary/10 blur-2xl transition-colors group-hover:bg-primary/20" />
          <MascotArtwork
            website={website}
            image={draft.image}
            alt={
              draft.copy[language].alt?.trim() ||
              draft.name.trim() ||
              (language === 'de' ? 'Maskottchen' : 'Mascot')
            }
          />
        </span>
        <span className="flex w-full items-center justify-between gap-2 font-heading text-lg font-semibold wrap-anywhere group-hover:text-primary sm:text-xl">
          {draft.name}
          {pencil}
        </span>
        <span className="mb-1 flex-1 text-sm leading-relaxed wrap-anywhere sm:text-base">
          {draft.copy[language].line || draft.copy[fallback].line}
        </span>
        <Status row={row} />
      </button>
    );
  const company = draft.kind === 'organization';
  const name = company
    ? draft.companyName
    : draft.copy[language].title ||
      draft.copy[fallback].title ||
      t('Persönliche Station');
  const text = company
    ? draft.copy[language].summary || draft.copy[fallback].summary
    : draft.copy[language].description || draft.copy[fallback].description;
  return (
    <OverflowTooltip text={text}>
      <button
        type="button"
        aria-label={name + t(' bearbeiten')}
        onClick={open}
        className="group relative grid w-full min-w-0 cursor-pointer grid-cols-[auto_1fr_auto] items-start gap-x-3 gap-y-1 rounded-lg py-5 text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring sm:gap-x-5 md:grid-cols-[8rem_auto_1fr_auto_auto] md:items-center md:py-7">
        <span className="col-start-2 text-sm leading-snug font-medium wrap-anywhere text-primary tabular-nums md:col-start-1 md:text-base">
          {draft.copy[language].periodLabel ||
            draft.copy[fallback].periodLabel ||
            t('Ohne Zeitraum')}
        </span>
        <span
          className={
            'relative col-start-1 row-span-3 row-start-1 grid size-10 place-items-center rounded-full md:col-start-2 md:row-span-1 md:size-12 ' +
            (company && draft.isCurrentEmployer
              ? 'bg-primary/15 text-primary'
              : 'bg-muted text-muted-foreground')
          }>
          <CareerMarker
            kind={company ? draft.marker : 'milestone'}
            className="size-5 md:size-6"
          />
        </span>
        <span className="col-start-2 flex min-w-0 flex-col gap-1 md:col-start-3">
          <span className="font-heading text-lg font-semibold wrap-anywhere group-hover:text-primary sm:text-xl">
            {name}
          </span>
          <span className="line-clamp-2 max-w-xl text-sm leading-relaxed wrap-anywhere text-muted-foreground sm:text-base">
            {text}
          </span>
          {company && draft.positions.length > 1 && (
            <span className="mt-1 text-sm text-muted-foreground">
              {draft.positions.length} {t('Rollen')}
            </span>
          )}
        </span>
        <span className="col-start-2 md:col-start-4">
          <Status row={row} />
        </span>
        <span className="col-start-3 row-start-1 self-center md:col-start-5">
          {pencil}
        </span>
      </button>
    </OverflowTooltip>
  );
}

function Entries({
  items,
  website,
  mascot,
  navigate,
}: {
  items: SectionRecord[];
  website: string;
  mascot: boolean;
  navigate: (entry: { id: string; kind: Kind }) => void;
}) {
  return (
    <div
      className={
        mascot
          ? 'grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-8 lg:grid-cols-4'
          : 'divide-y divide-border/60'
      }>
      {items.map((row) => (
        <Entry
          key={row.id}
          website={website}
          row={row}
          open={() => navigate({ id: row.id, kind: row.draft.kind })}
        />
      ))}
    </div>
  );
}

export function SectionWorkspace({
  section,
  initial,
  website,
  stage,
  sources,
}: Props) {
  const { t, language } = useCopy();

  const [records, setRecords] = useState(initial);
  const [arranging, setArranging] = useState(false);
  const [selected, select] = useState<{ id?: string; kind: Kind }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const mascot = section === 'mascots';
  const title = mascot ? t('Maskottchen') : t('Werdegang');
  function navigate(next?: typeof selected) {
    setArranging(false);
    select(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: 'start' });
    });
  }
  if (section === 'texts')
    return (
      <SectionEditor
        sources={sources}
        kind="intro"
        stage={stage}
        website={website}
        record={records[0]}
        heading={heading}
        nextOrder={1}
        onBack={() => navigate()}
        onChange={(row) => setRecords([row])}
      />
    );
  if (selected)
    return (
      <SectionEditor
        sources={sources}
        kind={selected.kind}
        website={website}
        stage={stage}
        heading={heading}
        record={records.find((row) => row.id === selected.id)}
        nextOrder={Math.min(
          9999,
          Math.max(
            0,
            ...records.map((row) =>
              Math.max(row.draft.order, row.publishedOrder ?? 0)
            )
          ) + 1
        )}
        onBack={() => navigate()}
        onChange={(row) => {
          setRecords((items) => [
            ...items.filter((item) => item.id !== row.id),
            row,
          ]);
          select({ id: row.id, kind: row.draft.kind });
        }}
      />
    );
  const sorted = [...records].sort(byPublication);
  const live = sorted.filter((r) => r.publishedRevision != null);
  const drafts = sorted.filter((r) => r.publishedRevision == null);
  if (arranging)
    return (
      <OrderEditor
        stage={stage}
        section={section}
        title={title}
        items={live.map((row) => orderItem(row, language))}
        onBack={() => navigate()}
        onSaved={(changes) => {
          setRecords((current) => applyOrder(current, changes));
          navigate();
        }}
      />
    );
  const add = <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />;
  return (
    <section className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-8 pb-12 sm:gap-10">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Image
            src={Orbit}
            alt=""
            className="size-14 shrink-0 object-contain sm:size-20"
            unoptimized
          />
          <div className="min-w-0 space-y-1">
            <h1
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-32 font-heading text-2xl font-semibold tracking-tight outline-none sm:text-4xl">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {stage === 'development'
                ? t('Entwicklung · Nur auf deiner lokalen Website')
                : t('Produktion · Öffentliche Website')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {live.length > 0 && (
            <a
              className={buttonVariants({ variant: 'ghost', size: 'lg' })}
              href={
                website +
                '/' +
                language +
                '#' +
                (mascot ? 'bubbles-verse' : 'werdegang')
              }
              target="_blank"
              rel="noopener noreferrer">
              Website{' '}
              <HugeiconsIcon icon={ArrowUpRight01Icon} data-icon="inline-end" />
            </a>
          )}
          {live.length > 1 && (
            <Button
              size="lg"
              variant="outline"
              onClick={() => setArranging(true)}>
              {t('Anordnen')}
            </Button>
          )}
          {mascot ? (
            <Button size="lg" onClick={() => navigate({ kind: 'mascot' })}>
              {add}
              {t('Neues Maskottchen')}
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button size="lg" />}>
                {add}
                {t('Neue Station')}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => navigate({ kind: 'organization' })}>
                    {t('Beruf oder Ausbildung')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => navigate({ kind: 'milestone' })}>
                    {t('Persönliche Station')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>
      {live.length > 0 ? (
        <Entries
          items={live}
          website={website}
          mascot={mascot}
          navigate={navigate}
        />
      ) : (
        <p className="text-muted-foreground">
          {mascot
            ? t('Die ersten Maskottchen erscheinen nach der Veröffentlichung.')
            : t(
                'Dein Werdegang erscheint mit der ersten veröffentlichten Station.'
              )}
        </p>
      )}
      {drafts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-heading text-xl font-semibold sm:text-2xl">
            {t('Entwürfe')}
          </h2>
          <Entries
            items={drafts}
            website={website}
            mascot={mascot}
            navigate={navigate}
          />
        </section>
      )}
    </section>
  );
}
