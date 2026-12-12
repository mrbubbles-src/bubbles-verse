import type { Language } from '@/data/languages';
import type { Dictionary } from '@/i18n/dictionaries';

import { cacheLife } from 'next/cache';
import Image from 'next/image';

import { Footer } from '@bubbles/footer';
import { faGithub, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowUpRight, Mail } from 'lucide-react';

import { paths } from '@/data/languages';
import { BackToTop } from './back-to-top';
import { LogbookSketch } from './logbook-sketch';
import { SectionSky } from './sky';
import { Wordmark } from './wordmark';

/** Caches the shared footer's current year while keeping the page prerenderable. */
export async function SiteFooter({
  language,
  labels,
}: {
  language: Language;
  labels: Dictionary['footer'];
}) {
  'use cache';
  cacheLife('hours');

  return (
    <>
      <Footer
        className="site-footer"
        hideCatppuccinCredit
        author="Manuel Fahrenholz"
        authorHref="https://github.com/mrbubbles-src"
        links={[
          {
            label: labels.imprint,
            href: paths[language].imprint,
            external: false,
          },
          {
            label: labels.privacy,
            href: paths[language].privacy,
            external: false,
          },
        ]}>
        <p>
          {labels.credit}{' '}
          <a
            href="https://github.com/catppuccin/catppuccin"
            target="_blank"
            rel="noopener noreferrer"
            className="touch-hitbox font-medium text-primary">
            Catppuccin
          </a>
        </p>
      </Footer>
      <BackToTop label={labels.top} />
    </>
  );
}

/** Pairs direct contact options with the original illustrated signature. */
export function Contact({ heading }: { heading: string }) {
  return (
    <section id="kontakt" tabIndex={-1} aria-labelledby="contact-title">
      <SectionSky />
      <div className="wrap">
        <div>
          <h2 id="contact-title">
            {heading}
            <LogbookSketch motif="letter" />
          </h2>
          <a className="mail-link" href="mailto:contact@mrbubbles-src.dev">
            <Mail aria-hidden /> contact@mrbubbles-src.dev
          </a>
          <div className="footer-links">
            <a
              className="text-link"
              href="https://github.com/mrbubbles-src"
              target="_blank"
              rel="noopener noreferrer">
              <FontAwesomeIcon icon={faGithub} aria-hidden /> GitHub{' '}
              <ArrowUpRight className="arrow-out" aria-hidden />
            </a>
            <a
              className="text-link"
              href="https://www.linkedin.com/in/manuel-fahrenholz"
              target="_blank"
              rel="noopener noreferrer">
              <FontAwesomeIcon icon={faLinkedin} aria-hidden /> LinkedIn{' '}
              <ArrowUpRight className="arrow-out" aria-hidden />
            </a>
          </div>
        </div>
        <div className="signature" role="img" aria-label="mrbubbles-src">
          <Image
            src="/images/bubbles-icon.webp"
            alt=""
            width={160}
            height={148}
          />
          <Wordmark />
        </div>
      </div>
    </section>
  );
}
