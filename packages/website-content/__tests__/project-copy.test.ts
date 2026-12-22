import { describe, expect, it } from 'vitest';

import {
  measureProjectCopy,
  projectDescriptionLimits,
} from '../src/project-copy';

describe('public project copy', () => {
  it.each(['featuredDescription', 'shortDescription'] as const)(
    'checks rendered graphemes for %s',
    (field) => {
      const limit = projectDescriptionLimits[field];
      const template = '👩🏽‍💻'.repeat(limit - 2) + '{mascot}{mascot}';
      expect(measureProjectCopy(field, template, 'Ü')).toMatchObject({
        length: limit,
        valid: true,
      });
      expect(measureProjectCopy(field, template, 'Öl')).toMatchObject({
        length: limit + 2,
        valid: false,
      });
      expect(measureProjectCopy(field, ' \n ', 'X').valid).toBe(false);
    }
  );
});
