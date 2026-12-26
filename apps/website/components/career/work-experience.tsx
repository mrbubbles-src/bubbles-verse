'use client';

import type { ChevronsUpDownIconHandle } from '@/components/career/chevrons-up-down-icon';
import type {
  CareerOrganization,
  CareerRole,
  PersonalMilestone,
} from '@/data/career';
import type { Language } from '@/data/languages';
import type { Dictionary } from '@/i18n/dictionaries';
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
import { webDestination } from '@bubbles/website-content/web-destination';
import { differenceInMonths, parse } from 'date-fns';
import {
  ArrowUpRight,
  BriefcaseBusinessIcon,
  ChevronDownIcon,
  GraduationCap,
  HeartHandshake,
  Rocket,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

import { CareerViewport } from '@/components/career/career-viewport';
import { ChevronsUpDownIcon } from '@/components/career/chevrons-up-down-icon';

/** Optional React icons belong to the registry component, outside the public data contract. */
export type ExperiencePositionItemType = CareerRole & {
  icon?: React.ReactElement;
};

export type ExperienceItemType = Omit<CareerOrganization, 'positions'> & {
  positions: ExperiencePositionItemType[];
};

type CareerCopy = {
  language: Language;
  labels: Dictionary['career'];
};

export type WorkExperienceProps = CareerCopy & {
  className?: string;
  /** @fumadocsHref #experienceitemtype */
  experiences: readonly (ExperienceItemType | PersonalMilestone)[];
};

/** Renders the career timeline from the supplied organizations and their roles. */
export function WorkExperience({
  className,
  experiences,
  language,
  labels,
}: WorkExperienceProps) {
  if (!experiences.length) return null;
  return (
    <CareerViewport
      className={cn('timeline', className)}
      label={labels.stations}>
      {experiences.map((experience) =>
        'positions' in experience ? (
          <ExperienceItem
            language={language}
            labels={labels}
            key={experience.id}
            experience={experience}
          />
        ) : (
          <div className="family" data-career-summary key={experience.id}>
            <span className="station-marker" aria-hidden>
              <HeartHandshake />
            </span>
            <p className="period">{experience.periodLabel}</p>
            <h3>{experience.title}</h3>
            <p>{experience.description}</p>
          </div>
        )
      )}
    </CareerViewport>
  );
}

export type ExperienceItemProps = CareerCopy & {
  experience: ExperienceItemType;
};

/** Groups the registry's role disclosures under one independent organization trigger. */
export function ExperienceItem({
  experience,
  language,
  labels,
}: ExperienceItemProps) {
  const Marker =
    experience.marker === 'education'
      ? GraduationCap
      : experience.marker === 'startup'
        ? Rocket
        : BriefcaseBusinessIcon;
  return (
    <Collapsible className="station">
      <h3 data-career-summary>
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
            className="size-5 text-primary group-aria-expanded:rotate-180 motion-safe:transition-transform motion-safe:duration-300"
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent className="career-panel">
        <div className="station-details flex flex-col gap-5">
          {experience.companyWebsite && (
            <a
              className="text-link self-start"
              href={experience.companyWebsite}
              target="_blank"
              rel="noopener noreferrer">
              {labels.website.replace(
                '{company}',
                () => experience.companyName
              )}
              <ArrowUpRight className="arrow-out shrink-0" aria-hidden />
            </a>
          )}
          {experience.positions.map((position) => (
            <ExperiencePositionItem
              language={language}
              labels={labels}
              key={position.id}
              position={position}
              countEndMonth={experience.marker !== 'education'}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export type ExperiencePositionItemProps = CareerCopy & {
  position: ExperiencePositionItemType;
  countEndMonth?: boolean;
};

/** Shows the period, Markdown description and optional skills of one position. */
export function ExperiencePositionItem({
  position,
  language,
  labels,
  countEndMonth = true,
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
  const duration =
    start && end
      ? formatDuration(start, end, labels, countEndMonth)
      : undefined;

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
              lang={language}>
              {position.title}
            </span>

            <span className="shrink-0 text-muted-foreground group-data-disabled/experience-position:hidden [&_svg]:h-lh [&_svg]:w-4">
              <ChevronsUpDownIcon
                ref={chevronsUpDownIconRef}
                initiallyOpen={position.isExpanded}
                duration={0.28}
              />
            </span>
          </span>
        </CollapsibleTrigger>
      </h4>
      {/* Separators are aria-hidden: a dl may only expose dt/dd groups, and these dividers are decorative. */}
      <dl className="relative z-1 flex flex-wrap items-center gap-2 pl-9 text-sm text-muted-foreground">
        {position.employmentType && (
          <>
            <div>
              <dt className="sr-only">{labels.type}</dt>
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
          <dt className="sr-only">{labels.dates}</dt>
          <dd className="flex items-center gap-0.5 tabular-nums">
            {start ? [start, end ?? labels.since].join(' – ') : labels.current}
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
              <dt className="sr-only">{labels.duration}</dt>
              <dd className="tabular-nums">{duration}</dd>
            </div>
          </>
        )}
      </dl>

      <CollapsibleContent className="career-panel">
        {position.description && (
          <Prose className="pt-2 pl-9">
            <ReactMarkdown
              skipHtml
              allowedElements={[
                'p',
                'em',
                'strong',
                'ul',
                'ol',
                'li',
                'a',
                'code',
                'br',
              ]}
              components={{
                a: ({ href, children }) =>
                  !href || !webDestination(href) ? (
                    <>{children}</>
                  ) : (
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      {children}
                    </a>
                  ),
              }}>
              {position.description}
            </ReactMarkdown>
          </Prose>
        )}
      </CollapsibleContent>

      {Array.isArray(position.skills) && position.skills.length > 0 && (
        <ul className="not-prose flex flex-wrap gap-1.5 pt-3 pl-9">
          {[...new Set(position.skills)].map((skill) => (
            <li key={skill} className="flex">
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
function formatDuration(
  start: string,
  end: string,
  { year, month }: Dictionary['career'],
  countEndMonth: boolean
): string {
  const startHasMonth = start.includes('.');
  const endHasMonth = end.includes('.');

  // Both year-only: granularity is years, no month arithmetic needed.
  if (!startHasMonth && !endHasMonth) {
    const years = parseInt(end, 10) - parseInt(start, 10);
    if (years <= 0) {
      return '';
    }
    return `${years} ${year}`;
  }

  const startDate = parsePeriodDate(start, 'first');
  const endDate = parsePeriodDate(end, 'last');

  // Employment covers both stated calendar months; education uses the elapsed month range.
  const totalMonths =
    differenceInMonths(endDate, startDate) + (countEndMonth ? 1 : 0);
  if (totalMonths <= 0) {
    return '';
  }

  if (totalMonths < 12) {
    return `${totalMonths} ${month}`;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (months === 0) {
    return `${years} ${year}`;
  }
  return `${years} ${year} ${months} ${month}`;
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
