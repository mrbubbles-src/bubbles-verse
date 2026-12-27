import type { ProjectLocale } from '@bubbles/website-content/projects';
import type {
  CareerDraft,
  PositionDraft,
} from '@bubbles/website-content/sections';

import { useId } from 'react';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import {
  careerMarkdownElements,
  formatDuration,
} from '@bubbles/website-content/career-presentation';
import { roleDraft } from '@bubbles/website-content/sections';
import { webDestination } from '@bubbles/website-content/web-destination';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

import { CareerMarker } from './career-marker';

function Role({
  role,
  language,
  education,
}: {
  role: PositionDraft;
  language: ProjectLocale;
  education: boolean;
}) {
  const roleId = useId();
  const { start, end } = role.employmentPeriod;
  const { title, description } = role.copy[language];
  const de = language === 'de';
  const period = start
    ? start + ' – ' + (end || (de ? 'heute' : 'present'))
    : de
      ? 'Aktuell'
      : 'Present';
  const duration =
    start &&
    end &&
    roleDraft.shape.employmentPeriod.safeParse(role.employmentPeriod).success
      ? formatDuration(
          start,
          end,
          de ? { year: 'J.', month: 'Mon.' } : { year: 'yr', month: 'mo' },
          !education
        )
      : '';
  return (
    <Collapsible defaultOpen={role.isExpanded}>
      <h4>
        <CollapsibleTrigger
          aria-labelledby={roleId}
          aria-describedby={roleId + '-period'}
          className="group flex w-full cursor-pointer items-center gap-2 text-left font-semibold">
          <CareerMarker className="mt-1 size-4 shrink-0 self-start text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span id={roleId}>{title || (de ? 'Neue Rolle' : 'New role')}</span>
            <span
              id={roleId + '-period'}
              className="mt-1 block text-sm font-normal text-muted-foreground tabular-nums">
              {period}
              {duration && ' · ' + duration}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 group-aria-expanded:rotate-180 motion-safe:transition-transform"
          />
        </CollapsibleTrigger>
      </h4>
      <CollapsibleContent className="space-y-2 ps-6 pt-1 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5">
        <ReactMarkdown
          skipHtml
          allowedElements={careerMarkdownElements}
          components={{
            a: ({ href, children }) =>
              href && webDestination(href) ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              ) : (
                <>{children}</>
              ),
          }}>
          {description ||
            (de
              ? 'Hier erscheint deine Beschreibung.'
              : 'Your description will appear here.')}
        </ReactMarkdown>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function CareerPreview({
  draft,
  language,
}: {
  draft: CareerDraft;
  language: ProjectLocale;
}) {
  const de = language === 'de';
  const personal = draft.kind === 'milestone';
  const heading = personal ? draft.copy[language].title : draft.companyName;
  const current = !personal && draft.isCurrentEmployer;
  const header = (
    <>
      <span className="grid size-10 shrink-0 place-items-center text-muted-foreground">
        <CareerMarker
          kind={personal ? 'milestone' : draft.marker}
          current={current}
        />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block text-sm font-medium text-primary tabular-nums">
          {draft.copy[language].periodLabel || (de ? 'Zeitraum' : 'Period')}
        </span>
        <span className="block font-heading text-lg font-semibold">
          {heading || (de ? 'Deine Station' : 'Your milestone')}
        </span>
        {!personal && (
          <span className="block text-sm leading-relaxed text-muted-foreground">
            {draft.copy[language].summary}
          </span>
        )}
      </span>
    </>
  );
  if (personal)
    return (
      <div lang={language} className="space-y-3 wrap-anywhere">
        <h3 className="flex items-center gap-3">{header}</h3>
        <p className="ps-13 leading-relaxed whitespace-pre-line">
          {draft.copy[language].description ||
            (de ? 'Hier erscheint dein Text.' : 'Your text will appear here.')}
        </p>
      </div>
    );
  const { companyWebsite, companyName, marker } = draft;
  return (
    <Collapsible lang={language} defaultOpen className="wrap-anywhere">
      <h3>
        <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 text-left">
          {header}
          <ChevronDown
            aria-hidden
            className="size-5 shrink-0 text-primary group-aria-expanded:rotate-180 motion-safe:transition-transform"
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent className="ms-5 mt-3 space-y-5 border-s border-primary/30 ps-4 sm:ps-8">
        {companyWebsite && webDestination(companyWebsite) && (
          <a
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
            href={companyWebsite}
            target="_blank"
            rel="noopener noreferrer">
            {de ? 'Website von ' + companyName : companyName + ' website'}
            <ArrowUpRight aria-hidden className="size-4 shrink-0" />
          </a>
        )}
        {draft.positions.map((role) => (
          <Role
            key={role.id + '-' + Boolean(role.isExpanded)}
            role={role}
            language={language}
            education={marker === 'education'}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
