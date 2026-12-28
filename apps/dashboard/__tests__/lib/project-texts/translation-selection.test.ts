import { translationSelection } from '@/lib/project-texts/translation-selection';

import { expect, it } from 'vitest';

const group = {
  id: 'role-a',
  topic: 'role',
  copy: {
    de: { title: 'Autor', description: ' ' },
    en: { title: 'Writer', description: 'Details' },
  },
} as const;
it('sends only selected non-empty fields in either direction', () => {
  const en = translationSelection([group], '', 'de', new Set());
  expect(en.to).toBe('en');
  expect(en.input).toEqual({
    from: 'de',
    topic: 'role',
    fields: { title: 'Autor' },
  });
  const de = translationSelection([group], '', 'en', new Set(['description']));
  expect(de.to).toBe('de');
  expect(de.input?.fields).toEqual({ title: 'Writer' });
  expect(de.taskKey).not.toBe(en.taskKey);
  expect(
    translationSelection([group], '', 'de', new Set(['title'])).input
  ).toBeUndefined();
});

it('binds previews to the active role, source and current target', () => {
  const first = translationSelection([group], 'role-a', 'de', new Set());
  for (const role of [
    { ...group, id: 'role-b', activeRole: true },
    { ...group, copy: { ...group.copy, en: { title: 'Edited' } } },
    { ...group, copy: { ...group.copy, de: { title: 'Neu' } } },
  ]) {
    const next = translationSelection([role], 'role-a', 'de', new Set());
    expect(next.taskKey).not.toBe(first.taskKey);
  }
  const second = {
    ...group,
    id: 'role-b',
    activeRole: true,
    copy: { ...group.copy, de: { title: 'Lehrer' } },
  };
  expect(
    translationSelection([group, second], 'role-a', 'de', new Set()).input
      ?.fields
  ).toEqual({ title: 'Lehrer' });
});

it('validates mascot width only for a selected description and forbids markers in alt text', () => {
  const project = {
    id: 'project',
    topic: 'project',
    copy: { de: { shortDescription: 'Mit {mascot}', alt: 'Bild' }, en: {} },
  } as const;
  const withMascot = { ...project, mentionLength: 6 };
  expect(
    translationSelection([project], '', 'de', new Set()).input
  ).toBeUndefined();
  expect(
    translationSelection([withMascot], '', 'de', new Set()).input?.mentionLength
  ).toBe(6);
  expect(
    translationSelection([project], '', 'de', new Set(['shortDescription']))
      .input
  ).toEqual({ from: 'de', topic: 'project', fields: { alt: 'Bild' } });
  expect(
    translationSelection(
      [{ ...withMascot, copy: { de: { alt: '{mascot}' }, en: {} } }],
      '',
      'de',
      new Set()
    ).input
  ).toBeUndefined();
});
