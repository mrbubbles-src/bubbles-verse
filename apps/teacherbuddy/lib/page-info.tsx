import type { RoutePageMeta, RoutePath } from '@/lib/page-meta';
import type { Language } from '@bubbles/ui/lib/languages';
import type { ReactNode } from 'react';

import { ROUTE_PAGE_META_BY_PATH, ROUTE_PATHS } from '@/lib/page-meta';

import { copy } from '@/i18n/copy';

type PageHelp = {
  purpose: ReactNode;
  howTo: Record<string, ReactNode>;
  outcome: ReactNode;
};

export type PageInfo = RoutePageMeta & {
  help: PageHelp;
};

/**
 * Route help content used by the info panel and header guidance UI.
 * Written in a warm, practical tone for classroom teachers.
 */
function buildGuides(language: Language): PageInfo[] {
  const { t, label } = copy[language];
  const guides: PageInfo[] = [
    {
      ...ROUTE_PAGE_META_BY_PATH['/'],
      help: {
        purpose: (
          <>
            {t(
              'Your home base. Everything starts here — pick a tool, jump into a lesson, or check on what you set up earlier. Think of it as your teaching control room.'
            )}
          </>
        ),
        howTo: {
          cards: (
            <>
              <strong>{t('Glance at the cards')}</strong>{' '}
              {t(
                'to find what you need — each one is a different classroom tool.'
              )}
            </>
          ),
          roster: (
            <>
              <strong>{t('New here?')}</strong>{' '}
              {t(
                'Head to Students first and get your class roster in. Everything else builds on that.'
              )}
            </>
          ),
          tools: (
            <>
              <strong>{t('Tap any card')}</strong>{' '}
              {t(
                'to jump straight to that tool. Generator for calling on students, Breakout Rooms for groups, Quizzes for building questions, and so on.'
              )}
            </>
          ),
          return: (
            <>
              <strong>{t('Come back anytime')}</strong>{' '}
              {t(
                '— this page is always just a tap away when you need to switch gears mid-lesson.'
              )}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'You always know where to go next, whether you are prepping before class or pivoting during one.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/students'],
      help: {
        purpose: (
          <>
            {t(
              'This is where your classes and rosters live. Create classes, import full class files, add students, and mark who is absent today. Every other tool uses the class you pick here.'
            )}
          </>
        ),
        howTo: {
          setup: (
            <>
              <strong>{t('Choose your setup style')}</strong>
              {t(
                ': add class names manually, or import a full class file that includes both class name and students.'
              )}
            </>
          ),
          import: (
            <>
              <strong>{t('Importing full classes?')}</strong>{' '}
              {t(
                'Use `.txt` lines like `Class Name: Student A, Student B` or a `.json` class object. If the class name already exists, that class roster is replaced with the imported students.'
              )}
            </>
          ),
          switchClass: (
            <>
              <strong>{t('Use the class dropdown')}</strong>{' '}
              {t(
                'to switch between rosters. Student imports from `.txt` add names only to the class you currently selected.'
              )}
            </>
          ),
          cleanup: (
            <>
              <strong>{t('Need to clean up?')}</strong>{' '}
              {t(
                'Edit, delete, mark absent, or remove the selected class or all classes from the controls beside the class selector.'
              )}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Clear, class-by-class rosters that keep generator picks, breakout groups, quiz play, and project lists accurate.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/generator'],
      help: {
        purpose: (
          <>
            {t(
              'Need to call on someone? This tool picks a random student from your roster so everyone gets a fair turn — no playing favorites, no forgetting who already went.'
            )}
          </>
        ),
        howTo: {
          class: (
            <>
              <strong>{t('Select a class first')}</strong>{' '}
              {t('so the draw uses the right roster for this lesson.')}
            </>
          ),
          draw: (
            <>
              <strong>{t('Tap "Draw"')}</strong>{' '}
              {t('to pick a random student. Their name pops up big and clear.')}
            </>
          ),
          continue: (
            <>
              <strong>{t('Keep going')}</strong>{' '}
              {t(
                '— each draw picks someone new so nobody gets called twice in a row.'
              )}
            </>
          ),
          reset: (
            <>
              <strong>{t('Gone through everyone?')}</strong>{' '}
              {t(
                'Hit reset to start a fresh round with all students back in the pool.'
              )}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Fair, random participation without the awkward "who has not gone yet?" moment.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/breakout-rooms'],
      help: {
        purpose: (
          <>
            {t(
              'Splits your class into groups instantly — great for partner work, lab stations, discussion circles, or any activity where you need teams fast.'
            )}
          </>
        ),
        howTo: {
          roster: (
            <>
              <strong>{t('Pick your class')}</strong>{' '}
              {t(
                'from the dropdown first so groups are built from the right roster.'
              )}
            </>
          ),
          size: (
            <>
              <strong>{t('Pick how many groups')}</strong>{' '}
              {t(
                'or how many students per group — whichever is easier for your activity.'
              )}
            </>
          ),
          generate: (
            <>
              <strong>{t('Tap generate')}</strong>{' '}
              {t('and the app shuffles your roster into random groups.')}
            </>
          ),
          retry: (
            <>
              <strong>{t('Not happy with the mix?')}</strong>{' '}
              {t('Just regenerate for a different arrangement.')}
            </>
          ),
          result: (
            <>
              <strong>{t('Happy with it?')}</strong>{' '}
              {t(
                'Use those groups for your lesson. Come back and regenerate whenever you need new ones.'
              )}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Ready-to-use student groups in seconds, instead of spending five minutes sorting kids into teams.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/quizzes'],
      help: {
        purpose: (
          <>
            {t(
              'Build and organize quiz sets before class so your live review runs smoothly. Write questions by hand, add optional quiz notes, and keep everything ready to reuse.'
            )}
          </>
        ),
        howTo: {
          create: (
            <>
              <strong>{t('Create a new quiz')}</strong>{' '}
              {t(
                'and give it a clear name (like "Ch. 5 Vocab" or "Friday Review"). Add an optional description if you want quick context later.'
              )}
            </>
          ),
          questions: (
            <>
              <strong>{t('Add questions one by one')}</strong>{' '}
              {t(
                'with a prompt and answer. Questions show up in an easy-to-scan card list where you can edit or remove them fast.'
              )}
            </>
          ),
          import: (
            <>
              <strong>{t('Need to import a bunch?')}</strong>{' '}
              {t(
                'Upload a JSON file. One quiz object loads into your draft (then tap Save Quiz to keep it). An array of quiz objects saves multiple quizzes right away.'
              )}
            </>
          ),
          play: (
            <>
              <strong>{t('Ready to use it live?')}</strong>{' '}
              {t('Head over to Quiz Play to run it with your class.')}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Polished quiz sets you can run immediately, reuse next term, and update in seconds when your lesson plan changes.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/play'],
      help: {
        purpose: (
          <>
            {t(
              'The live quiz screen for your classroom. It picks a random student and a question, then lets you reveal the answer when they are ready. Great for reviews, warm-ups, or exit tickets.'
            )}
          </>
        ),
        howTo: {
          class: (
            <>
              <strong>{t('Select your class first')}</strong>{' '}
              {t('so quiz draws use the right students for that period.')}
            </>
          ),
          quiz: (
            <>
              <strong>{t('Pick a quiz')}</strong>{' '}
              {t(
                'from the dropdown — these are the ones you built in Quiz Builder.'
              )}
            </>
          ),
          draw: (
            <>
              <strong>{t('Tap "Draw"')}</strong>{' '}
              {t('to get a random student + question combo.')}
            </>
          ),
          reveal: (
            <>
              <strong>{t('Give them a moment')}</strong>{' '}
              {t('to think, then tap "Reveal" to show the answer.')}
            </>
          ),
          repeat: (
            <>
              <strong>{t('Keep drawing')}</strong>{' '}
              {t('for more rounds. The timer up top helps you pace things.')}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Engaging, fair quiz rounds that keep the whole class on their toes — not just the hand-raisers.'
            )}
          </>
        ),
      },
    },
    {
      ...ROUTE_PAGE_META_BY_PATH['/projects'],
      help: {
        purpose: (
          <>
            {t(
              'Save student lineups for projects that span multiple days. Pick who is on each project, optionally group them into teams, and come back to the same list next week.'
            )}
          </>
        ),
        howTo: {
          class: (
            <>
              <strong>{t('Pick your class first')}</strong>{' '}
              {t('so this project list stays tied to the right roster.')}
            </>
          ),
          project: (
            <>
              <strong>{t('Name your project')}</strong>{' '}
              {t(
                'and pick a type so you can tell your lists apart (like "Science Fair" or "Book Club Groups").'
              )}
            </>
          ),
          members: (
            <>
              <strong>{t('Select the students')}</strong>{' '}
              {t(
                'who belong on this project. You can pick from your full roster.'
              )}
            </>
          ),
          groups: (
            <>
              <strong>{t('Want teams?')}</strong>{' '}
              {t(
                'Turn on grouping and set the group size — the app divides students automatically.'
              )}
            </>
          ),
          save: (
            <>
              <strong>{t('Save it')}</strong>{' '}
              {t(
                'and come back to edit, add students, or create a new list whenever you need.'
              )}
            </>
          ),
        },
        outcome: (
          <>
            {t(
              'Organized project lists you can pull up anytime — no more sticky notes or lost spreadsheets.'
            )}
          </>
        ),
      },
    },
  ];
  return guides.map((page) => ({
    ...page,
    title: label(page.title),
    description: label(page.description),
  }));
}
export const guidesByLanguage = {
  en: buildGuides('en'),
  de: buildGuides('de'),
};
export const PAGE_INFOS = guidesByLanguage.en;

/**
 * Route help content indexed by path for direct lookups.
 */
export const PAGE_INFO_BY_PATH = PAGE_INFOS.reduce<Record<RoutePath, PageInfo>>(
  (accumulator, page) => {
    accumulator[page.path] = page;
    return accumulator;
  },
  {} as Record<RoutePath, PageInfo>
);

/**
 * Returns page info for a top-level route path, or null when the path is unknown.
 */
export function getPageInfoByPath(pathname: string): PageInfo | null {
  if (!ROUTE_PATHS.includes(pathname as RoutePath)) {
    return null;
  }

  return PAGE_INFO_BY_PATH[pathname as RoutePath];
}
