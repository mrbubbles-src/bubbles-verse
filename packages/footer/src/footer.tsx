import type { Route } from 'next';
import type { StaticImageData } from 'next/image';

import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@bubbles/ui/lib/utils';

import type { FooterLanguage, LegalApp } from './legal';
import { footerLabels, legalLinks } from './legal';

import './footer.css';

export type FooterLink = {
  label: string;
  href: string;
  external?: boolean;
};

export type FooterProps = {
  /** Select a shared legal notice and the app-specific privacy destination. */
  app?: LegalApp | 'website';
  language?: FooterLanguage;
  /** Optional logo or app image displayed above the credits. */
  image?: {
    src: string | StaticImageData;
    alt: string;
    width?: number;
    height?: number;
  };
  /** Author name shown in the copyright line. */
  author?: string;
  /** URL the author name links to. */
  authorHref?: string;
  /** Navigation links rendered as a row (e.g. Impressum, Datenschutz). */
  links?: FooterLink[];
  /** Hide the default Catppuccin color theme credit. */
  hideCatppuccinCredit?: boolean;
  /** Optional class name for the footer. */
  className?: string;
  /** Extra content rendered after the footer text. */
  children?: React.ReactNode;
};

/** The same two-part signature on every app, including the public website. */
export function Footer({
  app,
  language = 'de',
  image,
  author = 'Manuel Fahrenholz',
  authorHref = 'https://github.com/mrbubbles-src',
  links = [],
  hideCatppuccinCredit = false,
  className,
  children,
}: FooterProps) {
  const destinations = app ? [...legalLinks(app, language), ...links] : links;

  return (
    <footer className={cn('bubbles-footer', className)} lang={language}>
      {image && (
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width ?? 240}
          height={image.height ?? 96}
          className="mx-auto h-auto w-auto max-w-[14rem] pt-6"
        />
      )}
      <div className="footer-row">
        <p>
          © {new Date().getFullYear()}{' '}
          <a href={authorHref} target="_blank" rel="noopener noreferrer">
            {author}
          </a>
          {destinations.length > 0 && (
            <span className="footer-notices">
              {destinations.map((link, index) => (
                <span key={link.href}>
                  {index > 0 && ' · '}
                  {link.external === false ? (
                    <Link href={link.href as Route} prefetch={false}>
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer">
                      {link.label}
                    </a>
                  )}
                </span>
              ))}
            </span>
          )}
        </p>
        {!hideCatppuccinCredit && (
          <p className="footer-credit">
            {footerLabels[language].credit}{' '}
            <a
              href="https://github.com/catppuccin/catppuccin"
              target="_blank"
              rel="noopener noreferrer">
              Catppuccin
            </a>
          </p>
        )}
        {children}
      </div>
    </footer>
  );
}
