import type { Language } from '@/data/languages';

export type CareerRole = {
  /** Unique identifier for the position */
  id: string;
  /** The job title or position name */
  title: string;
  /**
   * Employment period of the position.
   * Use "MM.YYYY" or "YYYY" format. Omit `end` for current roles.
   */
  employmentPeriod: {
    /** Known start date, e.g. "10.2022" or "2020". Omit when unconfirmed. */
    start?: string;
    /** End date; leave undefined for "Present". */
    end?: string;
  };
  /** The type of employment (e.g., "Full-time", "Part-time", "Contract") */
  employmentType?: string;
  /** A brief description of the position or responsibilities */
  description?: string;
  /** A list of skills associated with the position */
  skills?: string[];
  /** Indicates if the position details are expanded in the UI */
  isExpanded?: boolean;
};

export type CareerOrganization = {
  /** Unique identifier for the experience item */
  id: string;
  /** Name of the company where the experience was gained */
  companyName: string;
  /** Optional local logo or an image on an approved Next.js image host. */
  companyLogo?: string;
  /** Optional marker used in place of a local logo. */
  marker?: 'education' | 'startup';
  /** URL to the company's website. */
  companyWebsite?: string;
  /** Short overview shown before opening an organization. */
  summary?: string;
  /** Combined period for all roles at this organization. */
  periodLabel: string;
  positions: CareerRole[];
  /** Indicates if this is the user's current employer */
  isCurrentEmployer?: boolean;
};

/** A personal milestone is a full station, without an employer or a job title. */
export interface PersonalMilestone {
  id: string;
  periodLabel: string;
  title: string;
  description: string;
}

export type CareerEntry = CareerOrganization | PersonalMilestone;

/** Shares organization IDs, verified dates and disclosure defaults across languages. */
export function careerFor(language: Language): CareerEntry[] {
  const de = language === 'de';
  return [
    {
      id: 'novari',
      companyName: 'Novari Education',
      marker: 'startup',
      summary: de ? 'Mitgründer und Entwickler' : 'Co-founder and developer',
      periodLabel: de ? 'Heute' : 'Today',
      isCurrentEmployer: true,
      positions: [
        {
          id: 'novari-mitgruender',
          title: de ? 'Mitgründer' : 'Co-founder',
          employmentPeriod: {},
          isExpanded: true,
          description: de
            ? 'Wir bauen Novari Education zu zweit auf. Da bin ich so ein bisschen das Mädchen für alles. Mal sitze ich am Code für unsere Plattform, mal plane ich den nächsten Kurs. Und später unterrichte ich auch selbst.'
            : 'There are two of us building Novari Education, so I do a bit of everything. Some days I’m writing code for our platform, other days I’m planning the next course. I’ll be teaching, too.',
        },
      ],
    },
    {
      id: 'dci',
      companyName: 'Digital Career Institute',
      summary: de
        ? 'Vom Kursteilnehmer zum Junior Teacher'
        : 'From student to junior teacher',
      periodLabel: '2024 – 2025',
      positions: [
        {
          id: 'dci-junior',
          title: 'Junior Teacher',
          employmentPeriod: { start: '12.2024', end: '07.2025' },
          description: de
            ? 'Als ich am DCI angefangen habe, saß ich selbst noch im Kurs. Zwei Jahre später stand ich vorne und habe Webentwicklung unterrichtet.'
            : 'When I started at DCI, I was a student. Two years later I was at the front of the room teaching web development.',
        },
        {
          id: 'dci-assistant',
          title: 'Assistant Teacher',
          employmentPeriod: { start: '01.2024', end: '11.2024' },
          description: de
            ? 'Wenn jemand beim Programmieren nicht weiterkam, haben wir uns den Code zusammen angeschaut.'
            : 'Whenever someone got stuck, we’d sit down together and work through their code.',
        },
      ],
    },
    {
      id: 'dci-training',
      companyName: 'Digital Career Institute',
      marker: 'education',
      summary: de
        ? 'Mein Einstieg in die Webentwicklung'
        : 'My first steps into web development',
      periodLabel: '2022 – 2023',
      positions: [
        {
          id: 'dci-weiterbildung',
          title: de
            ? 'Weiterbildung Fullstack-Webentwicklung'
            : 'Full-stack web development course',
          employmentPeriod: { start: '09.2022', end: '09.2023' },
          description: de
            ? 'Im September 2022 ging’s für mich am DCI los. In den zwölf Monaten habe ich Webentwicklung gelernt und war nebenbei Tutor und Klassensprecher.'
            : 'I joined DCI in September 2022. I spent a year learning web development and also worked as a tutor and class representative.',
        },
      ],
    },
    {
      id: 'family',
      periodLabel: de ? 'Davor' : 'Earlier',
      title: de ? 'Unterstützung in der Familie' : 'Helping my family',
      description: de
        ? 'Bevor ich mit der Webentwicklung angefangen habe, habe ich Angehörige ehrenamtlich im Alltag und bei der Pflege unterstützt.'
        : 'Before I got into web development, I volunteered my time to help relatives with everyday tasks and personal care.',
    },
  ];
}
