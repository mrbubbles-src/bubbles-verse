import { catalog } from '@/lib/social';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { getCopy } from '@/i18n/server';

/**
 * Renders the global route-level loading skeleton shown during navigation.
 * Displays placeholder dashboard cards while server components stream.
 */
export default async function Loading() {
  const { t, language } = await getCopy();
  return (
    <>
      <noscript>
        <section className="mx-auto max-w-2xl space-y-5 leading-relaxed">
          <h1 className="text-3xl font-bold">{catalog[language][''].title}</h1>
          <p>
            {catalog[language][''].description}{' '}
            {t('Enable JavaScript to use these classroom tools.')}
          </p>
          <dl className="space-y-4">
            {Object.entries(catalog[language])
              .filter(([key]) => key)
              .map(([key, tool]) => (
                <div key={key}>
                  <dt className="font-semibold text-primary">{tool.title}</dt>
                  <dd>{tool.description}</dd>
                </div>
              ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            {t(
              'Your classes and quizzes stay in this browser. Clearing site data removes them.'
            )}
          </p>
        </section>
      </noscript>
      <div
        className="flex min-w-0 flex-col gap-4 [@media(scripting:none)]:hidden"
        role="status">
        <span className="sr-only">{t('Loading TeacherBuddy…')}</span>
        <Card aria-hidden="true" className="lg:gap-6 lg:py-6 xl:gap-8 xl:py-8">
          <CardHeader className="lg:px-6 xl:px-8">
            <CardTitle className="lg:text-lg">
              <Skeleton className="h-4 w-32" />
            </CardTitle>
            <CardDescription className="lg:text-base/relaxed">
              <Skeleton className="h-3 w-60 max-w-full" />
            </CardDescription>
          </CardHeader>
        </Card>
        <div aria-hidden="true" className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="lg:gap-6 lg:py-6 xl:gap-8 xl:py-8">
              <CardHeader className="flex flex-row items-start justify-between gap-2 lg:px-6 xl:px-8">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </CardHeader>
              <CardContent className="flex flex-col gap-3 lg:px-6 lg:text-base/relaxed xl:px-8">
                <Skeleton className="h-3 w-56 max-w-full" />
                <Skeleton className="h-7 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
