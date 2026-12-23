import { z } from 'zod';

export const homeTextLimits = {
  greeting: 28,
  hero: 320,
  family: 520,
  city: 60,
  country: 60,
} as const;
export const homeCopy = z.strictObject({
  greeting: z.string().trim().max(homeTextLimits.greeting),
  hero: z.string().trim().max(homeTextLimits.hero),
  family: z.string().trim().max(homeTextLimits.family),
  city: z.string().trim().max(homeTextLimits.city).optional(),
  country: z.string().trim().max(homeTextLimits.country).optional(),
});
export type HomeCopy = z.infer<typeof homeCopy>;
export const publicHomeCopy = homeCopy.refine((copy) =>
  Object.values(copy).every(Boolean)
);

/** Shared by a new Dashboard draft and the Website before the first publication. */
export const defaultHomeTexts = {
  de: {
    greeting: 'Hey, ich bin',
    city: 'Köln',
    country: 'Deutschland',
    hero: 'Schön, dich kennenzulernen! Im Netz bin ich als MrBubbles unterwegs. Ich entwickle kleine Helfer für den Alltag und bringe anderen das Programmieren bei.',
    family:
      'Mit dem Logo für TeacherBuddy war ich zum ersten Mal so richtig zufrieden. Seitdem haben meine kleinen Helfer alle ein bisschen was von Buddy. Für mich sind sie Geschwister.',
  },
  en: {
    greeting: 'Hey, I’m',
    city: 'Cologne',
    country: 'Germany',
    hero: 'Nice to meet you! I go by MrBubbles online. I build little tools that make everyday life easier, and I teach people how to code.',
    family:
      'TeacherBuddy was the first logo I was really happy with. Ever since then, every little helper I’ve made has had a bit of Buddy in them. I think of them as siblings.',
  },
} satisfies Record<'de' | 'en', HomeCopy>;
