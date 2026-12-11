import type { ExperienceItemType } from '@/components/career/work-experience';

export const career: ExperienceItemType[] = [
  {
    id: 'novari',
    companyName: 'Novari Education',
    marker: 'startup',
    summary: 'Mitgründer und Entwickler',
    periodLabel: 'Heute',
    isCurrentEmployer: true,
    positions: [
      {
        id: 'novari-mitgruender',
        title: 'Mitgründer',
        employmentPeriod: {},
        isExpanded: true,
        description:
          'Bei uns bin ich so ein bisschen das Mädchen für alles. Ich entwickle die Plattform, plane Kurse und werde später auch selbst unterrichten.',
      },
    ],
  },
  {
    id: 'dci',
    companyName: 'Digital Career Institute',
    marker: 'education',
    summary: 'Vom Kursteilnehmer zum Junior Teacher',
    periodLabel: '2022 – 2025',
    positions: [
      {
        id: 'dci-junior',
        title: 'Junior Teacher',
        employmentPeriod: { start: '11.2024', end: '07.2025' },
        description:
          'Inzwischen stand ich selbst vor dem Kurs und habe Webentwicklung unterrichtet.',
      },
      {
        id: 'dci-assistant',
        title: 'Assistant Teacher',
        employmentPeriod: { start: '01.2024', end: '11.2024' },
        description: 'Ich habe Teilnehmende beim Programmieren begleitet.',
      },
      {
        id: 'dci-weiterbildung',
        title: 'Weiterbildung Fullstack-Webentwicklung',
        employmentPeriod: { start: '09.2022', end: '09.2023' },
        description: 'Im Kurs war ich auch Tutor und Klassensprecher.',
      },
    ],
  },
];
