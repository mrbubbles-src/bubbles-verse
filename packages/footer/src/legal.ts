/** One registry for footer destinations, localized routes and the website's app notices. */
export const legalApps = {
  teacherbuddy: 'TeacherBuddy',
  'it-counts': 'It Counts',
  'the-coding-vault': 'The Coding Vault',
  dashboard: 'Bubbles-Verse Dashboard',
} as const;
export type LegalApp = keyof typeof legalApps;
export type FooterLanguage = 'de' | 'en';
export const legalPaths = {
  de: { imprint: '/de/impressum', privacy: '/de/datenschutz' },
  en: { imprint: '/en/legal-notice', privacy: '/en/privacy' },
} as const;
export const footerLabels = {
  de: {
    imprint: 'Impressum',
    privacy: 'Datenschutz',
    credit: 'Farben inspiriert von',
  },
  en: {
    imprint: 'Legal notice',
    privacy: 'Privacy',
    credit: 'Colours inspired by',
  },
};

export function isLegalApp(value: string): value is LegalApp {
  return Object.hasOwn(legalApps, value);
}

export function privacyPath(language: FooterLanguage, app?: LegalApp) {
  return legalPaths[language].privacy + (app ? '/' + app : '');
}

/** Never infer the public destination from untrusted request headers. */
export function legalLinks(
  app: LegalApp | 'website',
  language: FooterLanguage
) {
  const local = app === 'website';
  const base = local
    ? ''
    : process.env.NODE_ENV === 'development'
      ? 'http://website.mrbubbles.test:3000'
      : 'https://mrbubbles-src.dev';
  const labels = footerLabels[language];
  return [
    {
      label: labels.imprint,
      href: base + legalPaths[language].imprint,
      external: !local,
    },
    {
      label: labels.privacy,
      href: base + privacyPath(language, local ? undefined : app),
      external: !local,
    },
  ] as const;
}
