import { describe, expect, it } from 'vitest';

import type { CareerDraft, MascotDraft } from '../src/sections';
import { defaultHomeTexts } from '../src/home-copy';
import {
  localizeCareer,
  localizeMascot,
  mascotFolder,
  parsePublication,
  sectionDraft,
  sectionIssue,
  validMascotImage,
} from '../src/sections';

const mascot: MascotDraft = {
  kind: 'mascot',
  order: 1,
  name: 'Dotty',
  image: '/images/mascots/dotty.webp',
  copy: {
    de: { line: 'Das zählt!', story: 'Hilft beim Dranbleiben.' },
    en: { line: 'It counts!', story: 'Helps you keep going.' },
  },
};
const organization: Extract<CareerDraft, { kind: 'organization' }> = {
  kind: 'organization',
  order: 20,
  companyName: 'DCI',
  marker: 'education',
  companyWebsite: 'https://example.test/',
  copy: {
    de: { periodLabel: '2022 bis heute', summary: 'Kurs' },
    en: { periodLabel: '2022 to date', summary: 'Course' },
  },
  positions: [
    {
      id: 'course',
      employmentPeriod: { start: '09.2022', end: '2022' },
      copy: {
        de: { title: 'Fortbildung', description: 'Programmieren' },
        en: { title: 'Training', description: 'Coding' },
      },
    },
  ],
};
const snapshot = {
  language: 'en',
  stage: 'development',
  mascots: [localizeMascot('dotty', mascot, 'en')],
  career: [localizeCareer('dci', organization, 'en')],
  projects: [
    {
      id: 'demo',
      title: 'Demo',
      alt: '',
      mascotId: 'dotty',
      featuredDescription: 'Hi {mascot}',
      shortDescription: 'Test',
    },
  ],
};

describe('website sections', () => {
  it('accepts legacy mascots and exposes only the chosen image description', () => {
    expect(
      parsePublication(snapshot, 'development', 'en').mascots[0]?.alt
    ).toBeUndefined();
    const draft = {
      ...mascot,
      copy: {
        de: { ...mascot.copy.de, alt: 'Gelbe Figur' },
        en: { ...mascot.copy.en, alt: '  Yellow character  ' },
      },
    };
    const image = localizeMascot('dotty', draft, 'en');
    expect(
      parsePublication({ ...snapshot, mascots: [image] }, 'development', 'en')
        .mascots[0]?.alt
    ).toBe('Yellow character');
    expect(localizeMascot('dotty', draft, 'de').alt).toBe('Gelbe Figur');
    expect(() =>
      parsePublication(
        { ...snapshot, mascots: [{ ...image, alt: 'x'.repeat(241) }] },
        'development',
        'en'
      )
    ).toThrow();
  });
  it('keeps partially translated home copy in the editor and parses only the published locale', () => {
    const intro = { kind: 'intro', order: 1, copy: defaultHomeTexts } as const;
    expect(sectionIssue(intro)).toBeUndefined();
    expect(sectionDraft.safeParse({ ...intro, order: 2 }).success).toBe(false);
    const en = { ...intro.copy.en, hero: '' };
    expect(sectionIssue({ ...intro, copy: { ...intro.copy, en } })).toMatch(
      /Englisch/
    );
    const parse = (texts: unknown) =>
      parsePublication({ ...snapshot, texts }, 'development', 'en');
    expect(parse(intro.copy.en).texts).toEqual(intro.copy.en);
    expect(() => parse(en)).toThrow();
    expect(() => parse(intro.copy)).toThrow();
    expect(() =>
      parse({ ...intro.copy.en, greeting: 'a'.repeat(29) })
    ).toThrow();
    expect(parse(undefined)).not.toHaveProperty('texts');
  });
  it('keeps a personal milestone separate from an employer and publishes only the requested translation', () => {
    const draft: CareerDraft = {
      kind: 'milestone',
      order: 5,
      copy: {
        de: {
          periodLabel: '2022',
          title: 'Familie',
          description: 'Ehrenamtlich',
        },
        en: { periodLabel: '2022', title: 'Family', description: 'Unpaid' },
      },
    };
    expect(sectionIssue(draft)).toBeUndefined();
    expect(localizeCareer('family', draft, 'de')).toEqual({
      id: 'family',
      ...draft.copy.de,
    });
    expect(
      sectionDraft.safeParse({ ...draft, companyName: 'Firma' }).success
    ).toBe(false);
    const { career, mascots } = parsePublication(snapshot, 'development', 'en');
    expect(career[0]).toMatchObject({
      companyName: 'DCI',
      summary: 'Course',
      positions: [{ title: 'Training', description: 'Coding' }],
    });
    expect(mascots[0]).toEqual({
      id: 'dotty',
      name: 'Dotty',
      image: mascot.image,
      ...mascot.copy.en,
    });
    expect(JSON.stringify(career)).not.toMatch(/Programmieren|copy|order/);
  });
  it('allows unfinished drafts but requires both languages, unique roles and plausible dates at publication', () => {
    expect(sectionIssue(organization)).toBeUndefined();
    const first = organization.positions[0]!;
    const role = {
      ...first,
      id: 'next',
      copy: { ...first.copy, en: { ...first.copy.en, description: ' ' } },
    };
    expect(
      sectionIssue(
        sectionDraft.parse({ ...organization, positions: [first, role] })
      )
    ).toMatch(/Rolle 2 auf Englisch/);
    expect(sectionIssue({ ...mascot, image: undefined })).toMatch(/Bild/);
    expect(
      sectionIssue({
        ...mascot,
        copy: { ...mascot.copy, en: { line: '', story: 'Demo' } },
      })
    ).toMatch(/Englisch/);
    for (const employmentPeriod of [
      { start: '09.2022', end: '08.2022' },
      { end: '2021' },
    ]) {
      expect(
        sectionIssue({
          ...organization,
          positions: [{ ...first, employmentPeriod }],
        })
      ).toMatch(/Zeitraum/);
    }
    for (const invalid of [
      { positions: [first, first] },
      { positions: [{ ...first, employmentPeriod: { start: '13.2020' } }] },
      { companyWebsite: 'javascript:abc' },
      { companyWebsite: 'http://example.test' },
      { companyWebsite: 'https://me:password@example.test' },
      { order: 0 },
      { order: 10000 },
    ])
      expect(
        sectionDraft.safeParse({ ...organization, ...invalid }).success
      ).toBe(false);
  });
  it('accepts new mascots only from the same cloud, environment and folder', () => {
    const image =
      'https://res.cloudinary.com/demo/image/upload/v102/' +
      mascotFolder('development') +
      '/06add673-d7a8-4efb-8473-1892da468ce3.webp';
    expect(validMascotImage(image, 'development', 'demo')).toBe(true);
    expect(validMascotImage(image, 'production', 'demo')).toBe(false);
    for (const bad of [
      image.replace('demo', 'other'),
      image.replace('mascots', 'projects'),
      image + '?x',
      '/images/mascots/new.webp',
    ]) {
      expect(validMascotImage(bad, 'development', 'demo')).toBe(false);
    }
  });
  it('rejects broken references, duplicate IDs, draft fields and wrong environments or languages', () => {
    for (const invalid of [
      { language: 'de' },
      { stage: 'production' },
      { mascots: [] },
      { career: [...snapshot.career, ...snapshot.career] },
      { draft: mascot },
      { mascots: [{ ...snapshot.mascots[0], story: '  ' }] },
      { career: [{ ...snapshot.career[0], periodLabel: '' }] },
      { career: [{ ...snapshot.career[0], copy: organization.copy }] },
      {
        mascots: [
          { ...snapshot.mascots[0], image: 'https://example.test/file.webp' },
        ],
      },
    ])
      expect(() =>
        parsePublication({ ...snapshot, ...invalid }, 'development', 'en')
      ).toThrow();
  });
});
