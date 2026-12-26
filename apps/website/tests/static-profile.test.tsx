// @vitest-environment node

import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { CareerText, MascotStories } from '@/components/static-profile';
import { careerFor } from '@/data/career';
import { mascotsFor } from '@/data/mascots';
import { getDictionary } from '@/i18n/dictionaries';

it.each(['de', 'en'] as const)(
  'renders every published story and role without scripts in %s',
  async (language) => {
    const labels = await getDictionary(language);
    const mascots = mascotsFor(language);
    const career = careerFor(language);
    const doc = renderToStaticMarkup(
      <>
        <MascotStories items={mascots} />
        <CareerText entries={career} labels={labels.career} />
      </>
    );
    expect(doc.match(/<noscript>/g)).toHaveLength(2);
    for (const mascot of mascots) {
      expect(doc).toContain(mascot.name);
      expect(doc).toContain(mascot.story);
    }
    for (const entry of career) {
      if ('positions' in entry) {
        for (const role of entry.positions) expect(doc).toContain(role.title);
      } else expect(doc).toContain(entry.title);
    }
  }
);

it('treats editorial strings as text and skips embedded HTML and Markdown images', async () => {
  const { career } = await getDictionary('en');
  const doc = renderToStaticMarkup(
    <>
      <MascotStories
        items={[
          {
            id: 'one',
            name: 'Example',
            image: '/images/mascots/buddy.webp',
            alt: 'Illustration',
            line: '</noscript><script>',
            story: 'One story',
          },
        ]}
      />
      <CareerText
        labels={career}
        entries={[
          {
            id: 'company',
            companyName: '<Company>',
            periodLabel: '2025',
            positions: [
              {
                id: 'role',
                title: 'Developer',
                employmentPeriod: { start: '2025' },
                description:
                  '**Web** [Link](javascript:bad) ![Hidden](https://tracker.test/pixel) <img src="/tracking">',
              },
            ],
          },
        ]}
      />
    </>
  );
  expect(doc).toContain('alt="Illustration"');
  expect(doc).toContain('&lt;/noscript&gt;');
  expect(doc).toContain('<strong>Web</strong>');
  expect(doc).not.toMatch(/<script>|tracking|tracker|javascript:/i);
});
