import type { ExperienceItemType } from '@/components/career/work-experience';

export const career: ExperienceItemType[] = [
  {
    id: 'novari',
    companyName: 'Novari Education',
    periodLabel: 'Heute',
    isCurrentEmployer: true,
    positions: [
      {
        id: 'novari-mitgruender',
        title: 'Mitgründer',
        employmentPeriod: {},
        isExpanded: true,
        description:
          'Bei Novari kümmere ich mich um die Technik und den Aufbau unserer Kurse. Später werde ich auch selbst unterrichten.',
      },
    ],
  },
  {
    id: 'dci',
    companyName: 'Digital Career Institute',
    periodLabel: '2022 – 2025',
    positions: [
      {
        id: 'dci-junior',
        title: 'Junior Teacher',
        employmentPeriod: { start: '11.2024', end: '07.2025' },
        description: 'Eigene Unterrichtseinheiten in der Webentwicklung.',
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
