import Image from 'next/image';

import { Button } from '@bubbles/ui/shadcn/button';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowDown, ArrowUpRight, HeartHandshake, MapPin } from 'lucide-react';

import { WorkExperience } from '@/components/career/work-experience';
import { MascotFamily } from '@/components/mascot-family';
import { Projects } from '@/components/projects/projects';
import { Contact, SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { career } from '@/data/career';

/** Presents Manuel's projects and expandable career on the personal homepage. */
export default function Home() {
  return (
    <>
      <a href="#inhalt" className="skip-link">
        Zum Inhalt
      </a>
      <SiteHeader />
      <main id="inhalt">
        <div className="intro">
          <div className="intro-content wrap">
            <div className="intro-copy">
              <h1>
                Hey, ich bin <br />
                <span>Manuel.</span>
              </h1>
              <p>
                Ich entwickle Software und bringe anderen das Programmieren bei.
                Gerade bauen wir zu zweit Novari Education auf.
              </p>
              <div className="intro-actions">
                <Button
                  role="link"
                  nativeButton={false}
                  render={<a href="#projekte" />}
                  size="lg">
                  Meine Projekte{' '}
                  <ArrowDown aria-hidden data-icon="inline-end" />
                </Button>
                <a
                  className="text-link"
                  href="https://github.com/mrbubbles-src">
                  <FontAwesomeIcon icon={faGithub} aria-hidden /> GitHub{' '}
                  <ArrowUpRight aria-hidden />
                </a>
              </div>
            </div>
            <figure className="portrait">
              <Image
                src="/images/manuel.jpg"
                alt="Porträt von Manuel Fahrenholz"
                width={724}
                height={1086}
                sizes="(max-width: 640px) 40vw, (max-width: 1100px) 28vw, 320px"
                preload
              />
              <figcaption>
                <MapPin aria-hidden />
                Köln<span className="portrait-country">, Deutschland</span>
              </figcaption>
            </figure>
          </div>
        </div>
        <div className="wrap">
          <Projects />
        </div>
        <MascotFamily />
        <div className="wrap">
          <section
            className="career"
            id="werdegang"
            aria-labelledby="career-title">
            <h2 id="career-title">Werdegang</h2>
            <div className="timeline">
              <WorkExperience experiences={career} />
              <div className="family">
                <span className="station-marker" aria-hidden>
                  <HeartHandshake />
                </span>
                <p className="period">Davor</p>
                <h3>Unterstützung in der Familie</h3>
                <p>
                  Ich habe Angehörige ehrenamtlich im Alltag und bei der Pflege
                  unterstützt.
                </p>
              </div>
            </div>
          </section>
        </div>
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
