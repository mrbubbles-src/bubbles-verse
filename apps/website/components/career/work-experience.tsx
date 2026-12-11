'use client';

import type { ChevronsUpDownIconHandle } from '@/components/career/chevrons-up-down-icon';
import type { ComponentProps } from 'react';

import { useCallback, useRef } from 'react';

import Image from 'next/image';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/components/shadcn/collapsible';
import { Separator } from '@bubbles/ui/components/shadcn/separator';
import { cn } from '@bubbles/ui/lib/utils';
import { differenceInMonths, parse } from 'date-fns';
import {
  BriefcaseBusinessIcon,
  ChevronDownIcon,
  GraduationCap,
  Rocket,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

import { ChevronsUpDownIcon } from '@/components/career/chevrons-up-down-icon';

export type ExperiencePositionItemType = {
  /** Unique identifier for the position */
  id: string;
  /** The job title or position name */
  title: string;
  /**
   * Employment period of the position.
   * Use "MM.YYYY" or "YYYY" format. Omit `end` for current roles.
   */
  employmentPeriod: {
    /** Known start date, e.g. "10.2022" or "2020". Omit when unconfirmed. */
    start?: string;
    /** End date; leave undefined for "Present". */
    end?: string;
  };
  /** The type of employment (e.g., "Full-time", "Part-time", "Contract") */
  employmentType?: string;
  /** A brief description of the position or responsibilities */
  description?: string;
  /** An icon representing the position */
  icon?: React.ReactElement;
  /** A list of skills associated with the position */
  skills?: string[];
  /** Indicates if the position details are expanded in the UI */
  isExpanded?: boolean;
};

export type ExperienceItemType = {
  /** Unique identifier for the experience item */
  id: string;
  /** Name of the company where the experience was gained */
  companyName: string;
  /** Optional local logo or an image on an approved Next.js image host. */
  companyLogo?: string;
  /** Optional marker used in place of a local logo. */
  marker?: 'education' | 'startup';
  /** URL to the company's website. */
  companyWebsite?: string;
  /** Short overview shown before opening an organization. */
  summary?: string;
  /** Combined period for all roles at this organization. */
  periodLabel: string;
  positions: ExperiencePositionItemType[];
  /** Indicates if this is the user's current employer */
  isCurrentEmployer?: boolean;
};

export type WorkExperienceProps = {
  className?: string;
  /** @fumadocsHref #experienceitemtype */
  experiences: ExperienceItemType[];
};

/** Renders the career timeline from the supplied organizations and their roles. */
export function WorkExperience({
  className,
  experiences,
}: WorkExperienceProps) {
  return (
    <div className={className}>
      {experiences.map((experience) => (
        <ExperienceItem key={experience.id} experience={experience} />
      ))}
    </div>
  );
}

export type ExperienceItemProps = {
  experience: ExperienceItemType;
};

/** Groups the registry's role disclosures under one independent organization trigger. */
export function ExperienceItem({ experience }: ExperienceItemProps) {
  const Marker =
    experience.marker === 'education'
      ? GraduationCap
      : experience.marker === 'startup'
        ? Rocket
        : BriefcaseBusinessIcon;
  return (
    <Collapsible className="station">
      <h3>
        <CollapsibleTrigger className="career-trigger group w-full cursor-pointer text-left">
          {experience.companyLogo ? (
            <Image
              src={experience.companyLogo}
              alt=""
              width={18}
              height={18}
              className="station-marker"
            />
          ) : (
            <span
              aria-hidden
              className={cn(
                'station-marker',
                experience.isCurrentEmployer && 'current'
              )}>
              <Marker />
            </span>
          )}
          <span className="period">{experience.periodLabel}</span>
          <span>
            {experience.companyName}
            {experience.summary && (
              <span className="station-summary">{experience.summary}</span>
            )}
          </span>
          <ChevronDownIcon
            aria-hidden
            className="size-5 text-primary group-aria-expanded:rotate-180 motion-safe:transition-transform"
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent className="career-panel">
        <div className="station-details space-y-5">
          {experience.companyWebsite && (
            <a className="underline" href={experience.companyWebsite}>
              Website von {experience.companyName}
            </a>
          )}
          {experience.positions.map((position) => (
            <ExperiencePositionItem key={position.id} position={position} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export type ExperiencePositionItemProps = {
  position: ExperiencePositionItemType;
};

/** Shows the period, Markdown description and optional skills of one position. */
export function ExperiencePositionItem({
  position,
}: ExperiencePositionItemProps) {
  const chevronsUpDownIconRef = useRef<ChevronsUpDownIconHandle>(null);

  const handleOpenChange = useCallback((open: boolean) => {
    const controls = chevronsUpDownIconRef.current;
    if (!controls) return;

    if (open) {
      controls.startAnimation();
    } else {
      controls.stopAnimation();
    }
  }, []);

  const { start, end } = position.employmentPeriod;
  const duration = start && end ? formatDuration(start, end) : undefined;

  return (
    <Collapsible
      className="relative"
      defaultOpen={position.isExpanded}
      onOpenChange={handleOpenChange}
      disabled={!position.description}>
      <h4>
        <CollapsibleTrigger
          className={cn(
            'group/experience-position not-prose block w-full cursor-pointer text-left select-none disabled:cursor-default',
            'relative before:absolute before:-top-1 before:-right-1 before:-bottom-1.5 before:left-7 before:rounded-sm hover:before:bg-muted/30',
            'data-disabled:before:content-none'
          )}>
          <span className="relative z-1 mb-1 flex items-start gap-3 text-base">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-sm',
                'bg-muted text-muted-foreground',
                'border border-muted-foreground/15 ring-1 ring-border ring-offset-1 ring-offset-background',
                "[&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
              )}>
              {position.icon ?? <BriefcaseBusinessIcon />}
            </span>

            <span
              className="min-w-0 flex-1 font-medium text-balance wrap-anywhere text-foreground"
              lang="de">
              {position.title}
            </span>

            <span className="shrink-0 text-muted-foreground group-data-disabled/experience-position:hidden [&_svg]:h-lh [&_svg]:w-4">
              <ChevronsUpDownIcon ref={chevronsUpDownIconRef} duration={0.15} />
            </span>
          </span>
        </CollapsibleTrigger>
      </h4>
      {/* Separators are aria-hidden: a dl may only expose dt/dd groups, and these dividers are decorative. */}
      <dl className="relative z-1 flex flex-wrap items-center gap-2 pl-9 text-sm text-muted-foreground">
        {position.employmentType && (
          <>
            <div>
              <dt className="sr-only">Art der Tätigkeit</dt>
              <dd>{position.employmentType}</dd>
            </div>

            <Separator
              className="data-vertical:h-4 data-vertical:self-center"
              orientation="vertical"
              aria-hidden
            />
          </>
        )}

        <div>
          <dt className="sr-only">Zeitraum</dt>
          <dd className="flex items-center gap-0.5 tabular-nums">
            {start ? [start, end ?? 'heute'].join(' – ') : 'Aktuell'}
          </dd>
        </div>

        {duration && (
          <>
            <Separator
              className="data-vertical:h-4 data-vertical:self-center"
              orientation="vertical"
              aria-hidden
            />
            <div>
              <dt className="sr-only">Dauer</dt>
              <dd className="tabular-nums">{duration}</dd>
            </div>
          </>
        )}
      </dl>

      <CollapsibleContent className="career-panel">
        {position.description && (
          <Prose className="pt-2 pl-9">
            <ReactMarkdown>{position.description}</ReactMarkdown>
          </Prose>
        )}
      </CollapsibleContent>

      {Array.isArray(position.skills) && position.skills.length > 0 && (
        <ul className="not-prose flex flex-wrap gap-1.5 pt-3 pl-9">
          {position.skills.map((skill, index) => (
            <li key={index} className="flex">
              <Skill>{skill}</Skill>
            </li>
          ))}
        </ul>
      )}
    </Collapsible>
  );
}

/** Applies Markdown typography to position descriptions. */
function Prose({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'career-description text-sm leading-relaxed text-muted-foreground',
        className
      )}
      {...props}
    />
  );
}

/** Labels a skill associated with one position. */
function Skill({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border bg-muted/50 px-1.5 py-0.5 font-mono text-xs text-muted-foreground',
        className
      )}
      {...props}
    />
  );
}

/** Formats a completed period using the precision supplied by the author. */
function formatDuration(start: string, end: string): string {
  const startHasMonth = start.includes('.');
  const endHasMonth = end.includes('.');

  // Both year-only: granularity is years, no month arithmetic needed.
  if (!startHasMonth && !endHasMonth) {
    const years = parseInt(end, 10) - parseInt(start, 10);
    if (years <= 0) {
      return '';
    }
    return `${years} J.`;
  }

  const startDate = parsePeriodDate(start, 'first');
  const endDate = parsePeriodDate(end, 'last');

  // +1 to count both the start and end months inclusively.
  const totalMonths = differenceInMonths(endDate, startDate) + 1;
  if (totalMonths <= 0) {
    return '';
  }

  if (totalMonths < 12) {
    return `${totalMonths} Mon.`;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (months === 0) {
    return `${years} J.`;
  }
  return `${years} J. ${months} Mon.`;
}

/** Normalizes year-only dates to the relevant first or last month. */
function parsePeriodDate(str: string, fallbackMonth: 'first' | 'last'): Date {
  if (str.includes('.')) {
    return parse(str, 'MM.yyyy', new Date(2000, 0, 1));
  }
  return parse(
    `${fallbackMonth === 'last' ? '12' : '01'}.${str}`,
    'MM.yyyy',
    new Date(2000, 0, 1)
  );
}
