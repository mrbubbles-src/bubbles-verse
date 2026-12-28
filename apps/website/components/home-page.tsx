import type { Language } from '@/data/languages';
import type { WebsiteContent } from '@/data/website-content';
import type { Dictionary } from '@/i18n/dictionaries';

import Image from 'next/image';

import { Button } from '@bubbles/ui/shadcn/button';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowDown, ArrowUpRight, MapPin } from 'lucide-react';

import { WorkExperience } from '@/components/career/work-experience';
import { Crew } from '@/components/crew';
import { LogbookSketch } from '@/components/logbook-sketch';
import { MascotFamily } from '@/components/mascot-family';
import { Projects } from '@/components/projects/projects';
import { Contact, SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SectionSky, Sky } from '@/components/sky';
import { CareerText, MascotStories } from '@/components/static-profile';
import { profile } from '@/data/profile';
import { visibleSections } from '@/data/website-content';

/** Presents Manuel's projects and expandable career on the personal homepage. */
export function HomePage({
  language,
  dictionary,
  content: published,
  referenceIntro,
  emptyPreview,
}: {
  language: Language;
  dictionary: Dictionary;
  content: WebsiteContent;
  emptyPreview?: boolean;
  referenceIntro?: Dictionary['intro'];
}) {
  const { intro, navigation } = dictionary;
  // Only the bundled artwork has a smaller copy. Editors can replace it.
  const content = {
    ...published,
    mascots: published.mascots.map((item) =>
      item.image === '/images/mascots/dashboard.webp'
        ? { ...item, image: '/images/display/orbit.webp' }
        : item
    ),
  };
  const available = visibleSections(content);
  return (
    <>
      <a href="#inhalt" className="skip-link">
        {navigation.skip}
      </a>
      <SiteHeader
        language={language}
        labels={navigation}
        available={available}
        emptyPreview={emptyPreview}
      />
      <main id="inhalt">
        <div className="intro" id="about">
          <div className="intro-content wrap">
            <div className="intro-copy">
              <h1>
                {content.texts?.greeting ?? intro.greeting} <br />
                <span>Manuel.</span>
              </h1>
              <p data-measure={referenceIntro?.text}>
                <span>{content.texts?.hero ?? intro.text}</span>
              </p>
              <div className="intro-actions">
                {available.projects && (
                  <Button
                    role="link"
                    nativeButton={false}
                    size="lg"
                    render={
                      <a href="#projekte">
                        <span data-measure={referenceIntro?.projects}>
                          <span>{intro.projects}</span>
                        </span>
                        <ArrowDown
                          className="arrow-down"
                          aria-hidden
                          data-icon="inline-end"
                        />
                      </a>
                    }
                  />
                )}
                <a
                  className="text-link"
                  href={profile.github}
                  target="_blank"
                  rel="noopener noreferrer">
                  <FontAwesomeIcon icon={faGithub} aria-hidden /> GitHub{' '}
                  <ArrowUpRight className="arrow-out" aria-hidden />
                </a>
              </div>
            </div>
            <figure className="portrait">
              <Image
                src={profile.portrait}
                alt={intro.portrait}
                width={724}
                height={1086}
                sizes="(max-width: 640px) 46vw, (max-width: 1100px) 28vw, 320px"
                preload
              />
              <figcaption>
                <MapPin aria-hidden />
                <span>
                  {content.texts?.city ?? intro.city}
                  <span className="portrait-country">
                    , {content.texts?.country ?? intro.country}
                  </span>
                </span>
              </figcaption>
            </figure>
          </div>
          <Sky labels={dictionary.sky} />
        </div>
        <Projects
          labels={dictionary.projects}
          items={content.projects}
          mascots={content.mascots}
        />
        <MascotFamily
          labels={{
            ...dictionary.mascots,
            intro: content.texts?.family ?? dictionary.mascots.intro,
          }}
          items={content.mascots}
        />
        {available.mascots && <MascotStories items={content.mascots} />}
        <Crew labels={dictionary.crew} />
        {available.career && (
          <div className="career-band">
            <SectionSky scene="aurora" />
            <section
              className="career wrap"
              id="werdegang"
              tabIndex={-1}
              aria-labelledby="career-title">
              <h2 id="career-title">
                {dictionary.career.heading}
                <LogbookSketch motif="route" />
              </h2>
              <CareerText entries={content.career} labels={dictionary.career} />
              <WorkExperience
                experiences={content.career}
                language={language}
                labels={dictionary.career}
              />
            </section>
          </div>
        )}
        <Contact heading={dictionary.contact} />
      </main>
      <SiteFooter language={language} labels={dictionary.footer} />
    </>
  );
}
