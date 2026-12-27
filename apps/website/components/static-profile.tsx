import type { CareerEntry } from '@/data/career';
import type { Mascot } from '@/data/mascots';
import type { Dictionary } from '@/i18n/dictionaries';

import Image from 'next/image';

import ReactMarkdown from 'react-markdown';

import '@/app/static-profile.css';

export function MascotStories({
  items,
}: {
  items: (Mascot & { alt?: string })[];
}) {
  return (
    <noscript>
      <div className="static-stories">
        <div className="wrap">
          {items.map((item) => (
            <article key={item.id}>
              <Image
                unoptimized
                src={item.image}
                width={110}
                height={110}
                alt={item.alt?.trim() || item.name}
              />
              <h3>{item.name}</h3>
              <strong>{item.line}</strong>
              <p>{item.story}</p>
            </article>
          ))}
        </div>
      </div>
    </noscript>
  );
}

export function CareerText({
  entries,
  labels,
}: {
  entries: CareerEntry[];
  labels: Dictionary['career'];
}) {
  return (
    <noscript>
      <div className="static-career">
        {entries.map((entry) => (
          <article key={entry.id}>
            <p className="period">{entry.periodLabel}</p>
            {'positions' in entry ? (
              <>
                <h3>{entry.companyName}</h3>
                {entry.summary && <p>{entry.summary}</p>}
                {entry.positions.map(
                  ({ id, title, employmentPeriod, description }) => (
                    <div key={id}>
                      <h4>{title}</h4>
                      {employmentPeriod.start && (
                        <p className="period">
                          {employmentPeriod.start} –{' '}
                          {employmentPeriod.end ?? labels.since}
                        </p>
                      )}
                      {description && (
                        <ReactMarkdown
                          skipHtml
                          unwrapDisallowed
                          allowedElements={[
                            'p',
                            'em',
                            'strong',
                            'ul',
                            'ol',
                            'li',
                            'code',
                            'br',
                          ]}>
                          {description}
                        </ReactMarkdown>
                      )}
                    </div>
                  )
                )}
              </>
            ) : (
              <>
                <h3>{entry.title}</h3>
                <p>{entry.description}</p>
              </>
            )}
          </article>
        ))}
      </div>
    </noscript>
  );
}
