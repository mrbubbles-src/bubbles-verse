import Image from 'next/image';
import Link from 'next/link';

import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckListIcon,
  Flag01Icon,
  FlashIcon,
  Folder01Icon,
  HugeiconsIcon,
  PlayCircle02Icon,
  ShuffleIcon,
  Target01Icon,
  UserGroupIcon,
} from '@bubbles/ui/lib/hugeicons';

import { getCopy } from '@/i18n/server';
import Logo from '@/public/images/teacherbuddy-logo.png';

type Phase = {
  id: string;
  label: string;
  icon: typeof BookOpen01Icon;
  color: string;
  features: {
    title: string;
    description: string;
    href: string;
    icon: typeof UserGroupIcon;
  }[];
};

const phases: Phase[] = [
  {
    id: 'prepare',
    label: 'Prepare',
    icon: BookOpen01Icon,
    color: 'var(--chart-1)',
    features: [
      {
        title: 'Manage class lists',
        description: 'Add names and mark absences.',
        href: '/students',
        icon: UserGroupIcon,
      },
      {
        title: 'Create a quiz',
        description: 'Write questions and answers.',
        href: '/quizzes',
        icon: CheckListIcon,
      },
    ],
  },
  {
    id: 'start',
    label: 'Start',
    icon: FlashIcon,
    color: 'var(--chart-2)',
    features: [
      {
        title: 'Draw a name',
        description: 'Everyone gets a turn.',
        href: '/generator',
        icon: ShuffleIcon,
      },
    ],
  },
  {
    id: 'engage',
    label: 'Engage',
    icon: Target01Icon,
    color: 'var(--chart-4)',
    features: [
      {
        title: 'Create groups',
        description: 'Choose a size and shuffle.',
        href: '/breakout-rooms',
        icon: UserGroupIcon,
      },
      {
        title: 'Play a quiz',
        description: 'Pick a quiz and start a round.',
        href: '/play',
        icon: PlayCircle02Icon,
      },
    ],
  },
  {
    id: 'review',
    label: 'Review',
    icon: Flag01Icon,
    color: 'var(--chart-5)',
    features: [
      {
        title: 'Organize project teams',
        description: 'Keep track of who works together.',
        href: '/projects',
        icon: Folder01Icon,
      },
    ],
  },
];

export default async function DashboardCards() {
  const { t, label, href } = await getCopy();

  return (
    <div className="flex flex-col gap-6">
      <section className="py-2">
        <div className="mx-auto w-full max-w-5xl px-2 md:px-4 lg:px-6">
          <div className="mx-auto grid w-full max-w-4xl items-center gap-5 text-center md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] md:gap-8 md:text-left">
            <div className="mx-auto w-full max-w-[200px] shrink-0 md:mx-0 md:max-w-[240px] lg:max-w-[280px]">
              <Image
                src={Logo}
                alt={t(
                  'TeacherBuddy — free classroom management tools for teachers'
                )}
                width={895}
                height={372}
                sizes="(max-width: 768px) 200px, (max-width: 1024px) 240px, 280px"
                priority
                placeholder="blur"
                blurDataURL={Logo.blurDataURL}
              />
            </div>
            <div className="mx-auto max-w-[34rem] md:mx-0">
              <h1 className="text-xl font-bold tracking-tight text-foreground md:text-2xl lg:text-3xl">
                <span className="sr-only">TeacherBuddy · </span>
                {t('Everything you need,')}{' '}
                <span className="text-primary">{t('one dashboard.')}</span>
              </h1>
            </div>
          </div>
        </div>
      </section>

      <div className="relative flex flex-col gap-0">
        {phases.map((phase, phaseIndex) => {
          const isLast = phaseIndex === phases.length - 1;
          const nextPhaseColor = phases[phaseIndex + 1]?.color ?? phase.color;

          return (
            <div
              key={phase.id}
              className="relative flex gap-2 sm:gap-4 md:gap-6">
              <div className="flex flex-col items-center">
                <div className="relative z-10 flex size-10 shrink-0 items-center justify-center md:size-12">
                  <HugeiconsIcon
                    aria-hidden
                    icon={phase.icon}
                    strokeWidth={2}
                    className="size-4 md:size-5"
                    style={{ color: phase.color }}
                  />
                </div>
                {!isLast && (
                  <div
                    className="min-h-4 w-0.5 flex-1"
                    style={{
                      background: `linear-gradient(to bottom, ${phase.color}, ${nextPhaseColor})`,
                      opacity: 0.3,
                    }}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 pb-6">
                <h2
                  className="mb-2 flex min-h-10 items-center text-lg font-bold tracking-tight md:min-h-12 md:text-xl"
                  style={{ color: phase.color }}>
                  {label(phase.label)}
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  {phase.features.map((feature) => (
                    <Link
                      key={feature.href}
                      href={href(feature.href)}
                      className="group touch-hitbox flex items-center gap-3 rounded-xs bg-card px-3 py-3 hover:bg-muted/50 motion-safe:transition-colors sm:px-4">
                      <HugeiconsIcon
                        aria-hidden
                        icon={feature.icon}
                        strokeWidth={2}
                        className="size-5 shrink-0"
                        style={{ color: phase.color }}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5 wrap-anywhere">
                        <h3 className="text-base font-semibold text-foreground">
                          {label(feature.title)}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {label(feature.description)}
                        </p>
                      </div>
                      <HugeiconsIcon
                        aria-hidden
                        icon={ArrowRight01Icon}
                        strokeWidth={2}
                        className="size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                        style={{ color: phase.color }}
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
