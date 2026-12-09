import Image from 'next/image';

import { WorkExperience } from '@/components/career/work-experience';
import { Projects } from '@/components/projects/projects';
import { career } from '@/data/career';

/** Presents Manuel's projects and expandable career on the personal homepage. */
export default function Home() {
  return (
    <div className="site">
      <a href="#inhalt" className="skip-link">
        Zum Inhalt
      </a>
      <header className="site-header">
        <a className="wordmark" href="#inhalt">
          Manuel Fahrenholz
        </a>
        <nav aria-label="Hauptnavigation">
          <a href="#werdegang">Werdegang</a>
          <a href="#projekte">Projekte</a>
          <a href="#kontakt">Kontakt</a>
        </nav>
      </header>
      <main id="inhalt">
        <div className="intro">
          <div>
            <p className="location">Köln, Deutschland</p>
            <h1>
              Manuel
              <br />
              Fahrenholz
            </h1>
            <p className="focus">Webentwicklung und Unterricht</p>
          </div>
          <Image
            src="/images/manuel.jpg"
            alt="Porträt von Manuel Fahrenholz"
            width={346}
            height={520}
            sizes="(max-width: 600px) 29vw, 220px"
            className="portrait"
            preload
          />
        </div>
        <section
          className="career"
          id="werdegang"
          aria-labelledby="career-title">
          <h2 id="career-title">Werdegang</h2>
          <div>
            <WorkExperience experiences={career} />
            <div className="family">
              <p className="period">Davor</p>
              <h3>Unterstützung in der Familie</h3>
              <p>Ich habe Angehörige im Alltag unterstützt.</p>
            </div>
          </div>
        </section>
        <Projects />
      </main>
      <footer id="kontakt">
        <h2>Kontakt</h2>
        <a href="mailto:contact@mrbubbles-src.dev">contact@mrbubbles-src.dev</a>
        <a href="https://github.com/mrbubbles-src">GitHub ↗</a>
      </footer>
    </div>
  );
}
