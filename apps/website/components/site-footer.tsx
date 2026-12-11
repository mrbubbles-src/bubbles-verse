import { cacheLife } from 'next/cache';
import Image from 'next/image';

import { Footer } from '@bubbles/footer';
import { faGithub, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react';

/** Caches the shared footer's current year while keeping the page prerenderable. */
export async function SiteFooter() {
  'use cache';
  cacheLife('hours');

  return (
    <Footer
      className="site-footer"
      hideCatppuccinCredit
      author="Manuel Fahrenholz"
      authorHref="https://github.com/mrbubbles-src"
      links={[
        { label: 'Impressum', href: '/de/impressum', external: false },
        { label: 'Datenschutz', href: '/de/datenschutz', external: false },
      ]}>
      <a className="text-link" href="#oben">
        Nach oben <ArrowUp aria-hidden />
      </a>
    </Footer>
  );
}

/** Pairs direct contact options with the original illustrated signature. */
export function Contact() {
  return (
    <section id="kontakt" aria-labelledby="contact-title">
      <div className="wrap">
        <div>
          <h2 id="contact-title">Schreib mir.</h2>
          <a className="mail-link" href="mailto:contact@mrbubbles-src.dev">
            <Mail aria-hidden /> contact@mrbubbles-src.dev
          </a>
          <div className="footer-links">
            <a className="text-link" href="https://github.com/mrbubbles-src">
              <FontAwesomeIcon icon={faGithub} aria-hidden /> GitHub{' '}
              <ArrowUpRight aria-hidden />
            </a>
            <a
              className="text-link"
              href="https://www.linkedin.com/in/manuel-fahrenholz">
              <FontAwesomeIcon icon={faLinkedin} aria-hidden /> LinkedIn{' '}
              <ArrowUpRight aria-hidden />
            </a>
          </div>
        </div>
        <Image
          src="/images/bubbles-logo-full.webp"
          alt="mrbubbles-src"
          width={1338}
          height={590}
          sizes="(max-width:640px) 190px, 320px"
        />
      </div>
    </section>
  );
}
