import type { Language } from '@bubbles/ui/lib/languages';

import { localizedPages, socialMetadata } from '@bubbles/social-cards/metadata';

import { copy } from '@/i18n/copy';

export const brand = {
  name: 'TeacherBuddy',
  host: 'teacherbuddy.mrbubbles-src.dev',
  accent: '#ffb49a',
  glow: '#70413f',
};

/** The only public copy available to link crawlers. It never uses local app data. */
export const pages = {
  '': {
    title: 'TeacherBuddy',
    description:
      'Manage students, run quizzes, and organize class activities in one place.',
    caption: 'Games, groups and quizzes for your classroom.',
  },
  'breakout-rooms': {
    title: 'Breakout Rooms',
    description:
      'Instantly create randomised student groups for breakout sessions, discussions, or team activities.',
    caption: 'Split your class into groups for the next discussion.',
  },
  generator: {
    title: 'Student Generator',
    description:
      'Randomly pick students from your roster without repeats — perfect for fair participation in class.',
    caption: 'Pick someone at random and give everyone a turn.',
  },
  play: {
    title: 'Quiz Play',
    description:
      'Run live quizzes in class — randomly draw a student and question, then reveal the answer together.',
    caption: 'Ask a question, then reveal the answer together.',
  },
  projects: {
    title: 'Project Lists',
    description:
      'Build project lists, assign students to teams, and organise group work from your class roster.',
    caption: 'Build teams and organise your class projects.',
  },
  quizzes: {
    title: 'Quiz Builder',
    description:
      'Create custom quizzes with your own questions and answers. Build assessments for any subject in minutes.',
    caption: 'Write your own questions for the next class quiz.',
  },
  students: {
    title: 'Student Management',
    description:
      'Add students, mark absences, and keep your class roster organised — all from one simple dashboard.',
    caption: 'Keep your class list and attendance in one place.',
  },
};

export const catalog = localizedPages(pages, copy.de.label);

export function metadataFor(
  key: keyof typeof pages,
  language: Language = 'en'
) {
  const { href } = copy[language];
  return {
    ...socialMetadata({
      name: brand.name,
      language,
      copy: catalog[language][key],
      path: href(key ? '/' + key : '/'),
    }),
    alternates: {
      ...(key === '' && { types: { 'text/markdown': href('/index.md') } }),
      canonical: href(key ? '/' + key : '/'),
      languages: {
        de: copy.de.href(key ? '/' + key : '/'),
        en: copy.en.href(key ? '/' + key : '/'),
      },
    },
  };
}
